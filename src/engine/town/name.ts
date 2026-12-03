// The town's own name (6D Slice 7, V-259): the first moot held once the town is a village hears
// names from its own story (town.json `names`): the tale most of the living hold that has a name,
// a founder, and the first wedding; and from its land (V-268): the range above it and the trade
// most live by. A neighbour's name is never offered. Each who came speaks for the name that pulls
// them most (they hold the tale; they are the founder, the couple or their kin; the couple's
// friends); most voices win, the elder breaks a tie. The name is kept for good. A valley the lord
// chartered first keeps the charter's name (V-242); a charter granted later confirms this one.
import {
  hashString,
  list,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { elderOf, cameTo, mootsOf, talkersOf } from '../colony/index.ts';
import { addEntity, alive, entityOf, people, tableOf } from '../entity/index.ts';
import type { Schemas } from '../entity/index.ts';
import { bondsOf } from '../family/index.ts';
import { knownLeans } from '../lean/index.ts';
import { charterOf } from '../lord/index.ts';
import { valleyOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { storiesOf } from '../tales/index.ts';

export const NAME_TABLES: Schemas = {
  /** The town's own name (one row): the name, the line it was chosen on, the tick, and what it is
   * after (`tale`, `founder`, `wedding`, `lean`, `land` or `trade`). */
  town: { name: 'text', line: 'event', at: 'int', from: 'text' },
};

/** The town's own name, the line it was chosen on and when, once it has one. */
export function ownNameOf(
  world: WorldState,
): { name: string; line: number; at: number } | undefined {
  const row = tableOf(world, 'town')[0];
  if (!row) return undefined;
  return { name: row['name'] as string, line: row['line'] as number, at: row['at'] as number };
}

/** A name the moot may choose: what it is after, the line behind it, and how much it pulls each
 * person. */
interface Offer {
  name: string;
  why: string;
  from: string;
  line: number;
  pull: (p: EntityRow) => number;
}

const fill = (text: string, words: Record<string, unknown>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(words[k] ?? ''));

/** The tale most of the living hold that has a name in content, if any. */
function taleOffer(world: WorldState, content: EngineContent): Offer | undefined {
  const living = new Set(alive(world).map((p) => p.id));
  const held = tableOf(world, 'tale').filter((t) => living.has(t['person'] as number));
  const n = content.town.names;
  const best = storiesOf(world)
    .map((s) => {
      const words = JSON.parse(s['words'] as string) as Record<string, unknown>;
      const def = n.tales.find(
        (t) => t.tale === s['tale'] && (!t.has || Object.values(words).includes(t.has)),
      );
      return { s, words, def, holders: held.filter((t) => t['story'] === s.id) };
    })
    .filter((x) => x.def && x.holders.length > 0)
    .sort((a, b) => b.holders.length - a.holders.length || a.s.id - b.s.id)[0];
  if (!best) return undefined;
  const level = new Map(best.holders.map((t) => [t['person'] as number, t['teller'] as number]));
  return {
    name: best.def!.name,
    why: fill(best.def!.why, best.words),
    from: 'tale',
    line: best.s['event'] as number,
    pull: (p) => (!level.has(p.id) ? 0 : level.get(p.id) ? n.pull.heard : n.pull.saw),
  };
}

const parentsOf = (p: EntityRow): number[] => [p['mother'], p['father']].map(Number);

/** Whether `p` is `of`'s kin: partner, child or grandchild, parent or sibling. */
function kinOf(world: WorldState, p: EntityRow, of: EntityRow): boolean {
  if (p['partner'] === of.id || of['partner'] === p.id) return true;
  const byId = (id: number) => entityOf(world, 'person', id);
  const up = (r: EntityRow | undefined, depth: number): boolean =>
    !!r && depth > 0 && parentsOf(r).some((id) => id === of.id || up(byId(id), depth - 1));
  if (up(p, 2) || parentsOf(of).includes(p.id)) return true;
  return parentsOf(p).some((id) => id > 0 && parentsOf(of).includes(id));
}

/** The founder with the most living kin, living first (one who came on the first day). */
function founderOffer(world: WorldState, content: EngineContent): Offer | undefined {
  const living = alive(world);
  const kinCount = (f: EntityRow) => living.filter((p) => kinOf(world, p, f)).length;
  const founder = people(world)
    .filter((p) => !p['stranger'] && !p['mother'] && !p['father'])
    .map((f) => ({ f, kin: kinCount(f), here: f['status'] === 'alive' ? 1 : 0 }))
    .sort((a, b) => b.here - a.here || b.kin - a.kin || a.f.id - b.f.id)[0]?.f;
  if (!founder) return undefined;
  const n = content.town.names;
  const name = founder['name'] as string;
  return {
    name: `${name}${n.founder.ends[founder.id % n.founder.ends.length]!}`,
    why: fill(n.founder.why, { name }),
    from: 'founder',
    line: (founder['arrived'] as number | undefined) ?? 0,
    pull: (p) => (p.id === founder.id ? n.pull.self : kinOf(world, p, founder) ? n.pull.kin : 0),
  };
}

/** The oldest wedding standing (a bond is dropped when one of the couple dies): its couple pull most, their kin and friends a little. */
function weddingOffer(world: WorldState, content: EngineContent): Offer | undefined {
  const bond = bondsOf(world)
    .filter((b) => b['state'] === 'wed')
    .sort((a, b) => (a['line'] as number) - (b['line'] as number))[0];
  if (!bond) return undefined;
  const rows = people(world);
  const couple = [bond['a'], bond['b']].map((id) => rows.find((r) => r.id === id)!);
  const n = content.town.names;
  const friends = new Set(
    couple.filter((c) => c['status'] === 'alive').flatMap((c) => talkersOf(world, content, c)),
  );
  return {
    name: n.wedding.names[(bond.id + valleyKey(world)) % n.wedding.names.length]!,
    why: fill(n.wedding.why, { a: couple[0]!['name'], b: couple[1]!['name'] }),
    from: 'wedding',
    line: bond['line'] as number,
    pull: (p) =>
      couple.some((c) => c.id === p.id)
        ? n.pull.self
        : couple.some((c) => kinOf(world, p, c))
          ? n.pull.kin
          : friends.has(p.id)
            ? n.pull.friend
            : 0,
  };
}

/** A number of the valley's own, so lists of names are drawn from differently in each valley. */
const valleyKey = (world: WorldState): number => hashString(world.seed) % 997;

/** The range above the valley (region, read from the seed), if the map writes one: "Tal" from
 * "the Tal Range", "Blackspine" from "the Blackspine". */
function rangeWord(world: WorldState, content: EngineContent): string | undefined {
  const range = valleyOf(world.seed, content)?.valley.range ?? '';
  const word = range.replace(/^the /i, '').split(' ')[0] ?? '';
  return /^[A-Z][a-z]+$/.test(word) ? word : undefined;
}

/** A name from the range above the valley (V-268): everyone pulled a little. */
function rangeOffer(world: WorldState, content: EngineContent): Offer | undefined {
  const word = rangeWord(world, content);
  if (!word) return undefined;
  const n = content.town.names;
  const { ends, why } = n.land.range;
  const range = valleyOf(world.seed, content)!.valley.range;
  return {
    name: `${word}${ends[valleyKey(world) % ends.length]!}`,
    why: fill(why, { range }),
    from: 'land',
    line: world.begunEvent,
    pull: () => n.pull.friend,
  };
}

/** A name from the trade most of the living live by, once `least` do (V-268): they pull as kin. */
function tradeOffer(world: WorldState, content: EngineContent): Offer | undefined {
  const n = content.town.names;
  const t = n.land.trade;
  const by = new Map<string, number>();
  for (const p of alive(world)) {
    const trade = p['trade'] as string;
    if (Object.hasOwn(t.names, trade)) by.set(trade, (by.get(trade) ?? 0) + 1);
  }
  const [trade, count] = [...by].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? [];
  if (!trade || count! < t.least) return undefined;
  const names = t.names[trade]!;
  return {
    name: names[valleyKey(world) % names.length]!,
    why: fill(t.why, { trade, n: count }),
    from: 'trade',
    line: world.begunEvent,
    pull: (p) => (p['trade'] === trade ? n.pull.kin : 0),
  };
}

/** A name from the lean the valley was first known for (6U Slice 4, V-279 q7): those whose trade
 * works it speak for it as kin speak for a founder. */
function leanOffer(world: WorldState, content: EngineContent): Offer | undefined {
  const r = [...knownLeans(world)].sort(
    (a, b) => (a['known'] as number) - (b['known'] as number),
  )[0];
  const def = r && content.leans.kinds.find((k) => k.id === r['kind']);
  if (!r || !def) return undefined;
  const what = (r['what'] as string) || '';
  const What = what.charAt(0).toUpperCase() + what.slice(1);
  const name = def.town.names[valleyKey(world) % def.town.names.length]!.replace('{What}', What);
  const word = def.word.replace('{what}', what);
  return {
    name,
    why: fill(content.leans.townWhy, { word }),
    from: 'lean',
    line: r['known'] as number,
    pull: (p) => (p['trade'] === def.town.by ? content.town.names.pull.kin : 0),
  };
}

/** The names a neighbour already has: the region's places and its other valleys. */
function neighbourNames(world: WorldState, content: EngineContent): Set<string> {
  const v = valleyOf(world.seed, content);
  if (!v) return new Set();
  const out = new Set(v.region.sites.map((s) => s.name));
  for (const o of v.region.valleys) if (o.id !== v.valley.id) out.add(o.name);
  return out;
}

/** The names offered, distinct and none a neighbour's, in the order tale, founder, wedding, the
 * lean the valley is known for, the range, the trade. */
export function offersOf(world: WorldState, content: EngineContent): Offer[] {
  const taken = neighbourNames(world, content);
  const out: Offer[] = [];
  const from = [taleOffer, founderOffer, weddingOffer, leanOffer, rangeOffer, tradeOffer];
  for (const o of from.map((f) => f(world, content)))
    if (o && !taken.has(o.name) && !out.some((x) => x.name === o.name)) out.push(o);
  return out;
}

/** Who came speaks for the name that pulls them most (the first offered on a tie); someone pulled
 * by none says nothing. Most voices win; a tie goes to the elder's name, else the first. */
function choose(world: WorldState, offers: Offer[], came: EntityRow[]) {
  const votes = offers.map(() => [] as number[]);
  for (const p of came) {
    const pulls = offers.map((o) => o.pull(p));
    const top = Math.max(...pulls);
    if (top > 0) votes[pulls.indexOf(top)]!.push(p.id);
  }
  const most = Math.max(...votes.map((v) => v.length));
  const level = offers.map((_, k) => k).filter((k) => votes[k]!.length === most);
  const elder = elderOf(world);
  const byElder = level.length > 1 ? level.find((k) => votes[k]!.includes(elder)) : undefined;
  return {
    pick: byElder ?? level[0]!,
    votes,
    level: level.length > 1,
    byElder: byElder !== undefined,
  };
}

const count = (n: number): string => (n === 1 ? 'One' : String(n));

/** " 8 spoke for it; 4 for Stenastead.", and how a tie or silence was settled. */
function voiceWords(offers: Offer[], c: ReturnType<typeof choose>): string {
  const { votes, pick } = c;
  if (!votes[pick]!.length) return ' Nobody spoke up for any name, so the first offered stood.';
  const others = offers
    .map((o, k) => ({ o, n: votes[k]!.length, k }))
    .filter((x) => x.k !== pick && x.n > 0)
    .map((x) => `${String(x.n)} for ${x.o.name}`);
  const tie = !c.level
    ? ''
    : c.byElder
      ? ' It was level, and the elder spoke for it.'
      : ' It was level, and the first offered stood.';
  const rest = others.length ? `; ${list(others)}` : '';
  return ` ${count(votes[pick]!.length)} spoke for it${rest}.${tie}`;
}

/** Hourly from the naming stage: the first moot held since the town reached it names the town,
 * unless it has a name or a charter already. */
export function nameTown(ctx: SystemContext, stage: number, since: number): void {
  const { world, content, state } = ctx;
  if (ownNameOf(world) || charterOf(world) || state['named']) return;
  const at = content.town.stages.findIndex((s) => s.id === content.town.names.stage);
  if (at < 0 || stage < at) return;
  const m = mootsOf(world)
    .filter((x) => x['kind'] === 'moot' && x['state'] === 'held' && (x['line'] as number) > 0)
    .at(-1);
  // Each moot is weighed once, the hour it is held.
  if (!m || (m['at'] as number) < since || m['line'] === state['tried']) return;
  state['tried'] = m['line'] as number;
  const came = alive(world).filter((p) => cameTo(m).includes(p.id));
  if (!came.length) return;
  const offers = offersOf(world, content);
  if (!offers.length) return;
  const c = choose(world, offers, came);
  const { pick, votes } = c;
  const won = offers[pick]!;
  const line = ctx.emit('town.named', {
    causes: [m['line'] as number, ...offers.map((o) => o.line)].filter((l) => l > 0),
    actors: votes[pick]!,
    data: {
      stage: content.town.stages[stage]!.name,
      name: won.name,
      why: won.why,
      words: voiceWords(offers, c),
    },
  });
  addEntity(world, 'town', { name: won.name, line, at: world.tick, from: won.from });
  state['named'] = line;
}
