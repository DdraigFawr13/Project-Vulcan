// The elder (P6.6, proposal P1, V-158, V-173): every `every` days each villager looks to the one
// they trust most (`vote.ts`), and whoever most look to, with `vote.least` at least and nobody
// level, is elder. Trust everyone sees comes from being of the founding band, traits, the roles
// they hold, how many have heard a tale from them lately and how many laws they keep. Their friends (those they told a tale or heard one from in `friendDays`,
// and those they share a house with) lean their way on every law (law `weigh.ts`). An elder's
// death shakes standing for a season.
import {
  pronouns,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { homeHouse } from '../health/index.ts';
import { rolesOf } from '../self/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { addCause } from './standing.ts';
import { colonyRow, elderOf, standingOf } from './tables.ts';
import { tally, type Candidate } from './vote.ts';
import { alive, ofPerson, entityOf } from '../entity/index.ts';
import { addMemory } from '../needs/index.ts';

/** Everyone `p` told a tale or heard one from since `day`. */
function talkedWith(world: WorldState, p: number, day: number): Set<number> {
  const out = new Set<number>();
  for (const t of world.entities['tale'] ?? []) {
    if ((t['day'] as number) < day) continue;
    if (t['teller'] === p) out.add(t['person'] as number);
    else if (t['person'] === p && t['teller']) out.add(t['teller'] as number);
  }
  out.delete(p);
  return out;
}

/** How many others `p` told a tale since `day`. */
function toldSince(world: WorldState, p: number, day: number): number {
  const said = (world.entities['tale'] ?? []).filter(
    (t) => t['teller'] === p && (t['day'] as number) >= day,
  );
  return new Set(said.map((t) => t['person']).filter((q) => q !== p)).size;
}

/** A dark path the valley knows (6E): engine dark's `path` table, read as data; and lies told
 * about `p` (the `slander` tale), by how many others hold one, up to three. */
function knownAs(world: WorldState, content: EngineContent, p: EntityRow): [number, string][] {
  const e = content.colony.elder;
  const known: [number, string][] = ofPerson(world, 'path', p.id)
    .filter((r) => r['known'] && !r['ended'])
    .map((r) => {
      const def = content.callings.callings.find((c) => c.id === r['path']);
      return [e.known, `known as ${def?.known ?? 'what they are'}`];
    });
  const lies = new Set(
    (world.entities['story'] ?? [])
      .filter((s) => s['tale'] === 'slander' && s['about'] === p.id)
      .map((s) => s.id),
  );
  // Few are lied about, and the tales are the longest table there is.
  const heard = new Set(
    (lies.size ? (world.entities['tale'] ?? []) : [])
      .filter((t) => t['person'] !== p.id && t['teller'] && lies.has(t['story'] as number))
      .map((t) => t['person']),
  ).size;
  if (heard) known.push([e.slandered * Math.min(heard, 3), 'talked about']);
  return known;
}

/** Whether folk of `p`'s old home raided the valley in the last `kin.days` (P8 Slice 5, V-381;
 * the raids' `raid` table, read as data). */
const kinRaided = (world: WorldState, content: EngineContent, p: EntityRow): boolean =>
  (world.entities['raid'] ?? []).some(
    (r) =>
      r['line'] &&
      r['neighbour'] === p['home'] &&
      world.tick - (r['at'] as number) < content.colony.elder.kin.days * TICKS_PER_DAY,
  );

/** `p`'s trust and the words for its two biggest parts. */

export function trustOf(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
): { trust: number; why: string[] } {
  const e = content.colony.elder;
  const parts: [number, string][] = [];
  if (!p['stranger']) parts.push([e.founder, 'one of the founding band']);
  for (const t of ofPerson(world, 'trait', p.id))
    if (e.traits[t['trait'] as string]) {
      const name = content.traits.find((d) => d.id === t['trait'])?.name ?? (t['trait'] as string);
      parts.push([e.traits[t['trait'] as string]!, name.toLowerCase()]);
    }
  for (const r of rolesOf(world, p.id)) {
    const by = e.roles[r['role'] as string] ?? 0;
    const name = content.self.roles.find((d) => d.id === r['role'])?.name ?? '';
    if (by) parts.push([by, `seen as ${name}`]);
  }
  const day = Math.floor(world.tick / TICKS_PER_DAY) - e.friendDays;
  const heard = toldSince(world, p.id, day);
  const listened = Math.min(e.listeners, heard) * e.listener;
  if (listened) parts.push([listened, `listened to by ${heard}`]);
  const keeps = ofPerson(world, 'answer', p.id).filter((a) => a['answer'] === 'obeys').length;
  if (keeps * e.keeps) parts.push([keeps * e.keeps, 'keeps the laws']);
  parts.push(...knownAs(world, content, p));
  if (kinRaided(world, content, p)) parts.push([e.kin.by, 'kin of the raiders']);
  const trust = parts.reduce((n, [by]) => n + by, 0);
  const why = parts
    .filter(([by]) => by > 0)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 2)
    .map(([, w]) => w);
  return { trust, why };
}

/** The living `p` told a tale or heard one from in `friendDays` (callings' friends, 6B). */
export function talkersOf(world: WorldState, content: EngineContent, p: EntityRow): number[] {
  const day = Math.floor(world.tick / TICKS_PER_DAY) - content.colony.elder.friendDays;
  const people = alive(world);
  return [...talkedWith(world, p.id, day)]
    .filter((q) => people.some((x) => x.id === q))
    .sort((a, b) => a - b);
}

/** `p`'s friends: those they talked with in `friendDays`, and their housemates. */
function nearOf(world: WorldState, content: EngineContent, p: EntityRow): number[] {
  const out = new Set(talkersOf(world, content, p));
  const home = homeHouse(world, content, p);
  if (home) for (const q of alive(world)) if (homeHouse(world, content, q) === home) out.add(q.id);
  out.delete(p.id);
  return [...out].sort((a, b) => a - b);
}

/** The elder's friends, who lean their way on every law. */
export const friendsOf = (ctx: SystemContext, elder: EntityRow): number[] =>
  nearOf(ctx.world, ctx.content, elder);

/** The words for why they were chosen: how many look to them, their trust, and a fallen elder. */
function whyWords(
  content: EngineContent,
  best: Candidate & { votes: number; why: string[] },
  people: number,
  fallen: string,
): string {
  const v = content.colony.elder.vote;
  const looks = v.looks
    .replace('{votes}', String(best.votes))
    .replace('{people}', String(people))
    .replace('{them}', pronouns(best.p).them);
  const trust = best.why.length ? `, ${best.why.join(' and ')}` : '';
  return `${looks}${trust}${fallen ? `; ${v.fallen.replace('{name}', fallen)}` : ''}`;
}

/** How a vote went: the one most looked to, whether it was firm, and how many voted. */
export interface Count {
  best: Candidate & { votes: number; why: string[] };
  /** The runner-up, if anyone voted for them (6E Slice 4: passed over). */
  next?: (Candidate & { votes: number }) | undefined;
  firm: boolean;
  of: number;
  fell: boolean;
}

/** The vote of `voters` (those who came to the moot, 6D), counted but not yet applied. */
export function countVote(ctx: SystemContext, voters: EntityRow[]): Count | undefined {
  const { world, content } = ctx;
  const e = content.colony.elder;
  const row = colonyRow(world)!;
  const held = elderOf(world);
  const standing = standingOf(world, content);
  const fell =
    !!held && ((row['took'] as number | undefined) ?? standing) - standing >= e.vote.drop;
  const cands = alive(world)
    .map((p) => ({ p, ...trustOf(world, content, p) }))
    .filter((c) => c.trust >= e.least);
  const near = (p: EntityRow) => new Set(nearOf(world, content, p));
  const boost = (c: Candidate) => (c.p.id === held && !fell ? e.vote.incumbent : 0);
  const votes = tally(world, content, voters, cands, near, boost);
  const ranked = cands
    .map((c) => ({ ...c, votes: votes.get(c.p.id) ?? 0 }))
    .sort((a, b) => b.votes - a.votes || b.trust - a.trust || a.p.id - b.p.id);
  const [best, next] = ranked;
  if (!best) return undefined;
  const firm = best.votes >= e.vote.least && (!next || best.votes > next.votes);
  return { best, next: next?.votes ? next : undefined, firm, of: voters.length, fell };
}

/** A firm vote for someone new (any vote, with no elder) makes them elder, a line citing `cause`; the elder's friends are
 * worked out again either way. */
export function applyVote(ctx: SystemContext, c: Count | undefined, cause: number): void {
  const { world, content } = ctx;
  const row = colonyRow(world)!;
  const held = elderOf(world);
  const people = alive(world);
  // With no elder (dead, or never chosen), the one most looked to takes it even without a firm
  // vote, so the colony is never left leaderless by a thin moot (6D review).
  const take = !!c && (c.firm || (!held && c.best.votes > 0));
  if (c && take && c.best.p.id !== held) {
    const was = people.find((p) => p.id === held);
    const why = whyWords(content, c.best, c.of, c.fell && was ? (was['name'] as string) : '');
    row['elder'] = c.best.p.id;
    row['took'] = standingOf(world, content);
    row['why'] = why;
    row['line'] = ctx.emit('colony.elder', {
      causes: cause ? [cause] : [],
      actors: [c.best.p.id],
      data: { name: c.best.p['name'] as string, why },
    });
  }
  passedOver(ctx, c, cause);
  const elder = people.find((p) => p.id === row['elder']);
  row['friends'] = elder ? friendsOf(ctx, elder) : [];
}

/** At a moot's vote, the runner-up keeps a memory of being passed over for the elder (6E Slice 4,
 * the schemer's opening). */
function passedOver(ctx: SystemContext, c: Count | undefined, cause: number): void {
  const elder = elderOf(ctx.world);
  if (!cause || !c?.next || !elder || c.next.p.id === elder) return;
  addMemory(ctx, c.next.p.id, ctx.content.colony.elder.vote.passed, cause, elder);
}

/** Works out who the elder is by everyone's vote (the founding band's first choosing). */
export const pickElder = (ctx: SystemContext): void =>
  applyVote(ctx, countVote(ctx, alive(ctx.world)), 0);

/** An elder who died: standing is shaken for a season, and nobody is elder until the next pick. */
export function elderGone(ctx: SystemContext): void {
  const { world, content } = ctx;
  const row = colonyRow(world);
  const id = elderOf(world);
  if (!row || !id) return;
  const p = entityOf(world, 'person', id);
  if (p && p['status'] === 'alive') return;
  row['elder'] = 0;
  row['friends'] = [];
  if (!p || p['status'] !== 'dead') return;
  const d = content.colony.standing.elderDied;
  const died = ofPerson(world, 'body', id)[0]?.['died'];
  const text = d.text.replace('{name}', p['name'] as string);
  addCause(
    ctx,
    'elderDied',
    d,
    text,
    typeof died === 'number' && died ? [died] : [row['line'] as number],
  );
}
