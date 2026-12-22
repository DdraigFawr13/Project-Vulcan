// The moot (6D Slice 3, V-245 q4, V-248): every `moot.every` days, on day `moot.on` of the week,
// at `moot.hour`, the grown-ups are called to the hall (people `moot.ts` walks them there). Each
// with a grudge (a law they refuse, or bad blood with the elder) stays home with a line, unless
// half or more share one: then they all come, and it is a protest. An hour later the moot is held
// among those who came: the elder is voted by them, open petitions are spoken (`talk.ts`), a law
// changed since the last moot is talked over, and whoever stood outside the full hall is counted.
import {
  list,
  pronouns,
  TICKS_PER_DAY,
  today,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { hallTiles } from '../build/index.ts';
import { addEntity, alive, removeEntity } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { isDown, openWounds } from '../health/index.ts';
import { lawDef, settingOf } from '../law/index.ts';
import { memoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { applyVote, countVote, type Count } from './elder.ts';
import { cameTo, elderOf, factionOf, lastOf, mootsOf } from './tables.ts';
import { slackSeason } from './slack.ts';
import { speakPetitions, talkOver } from './talk.ts';

/** Whether today is a moot day (`kind` moot) or the elder's chair (`kind` chair). */
export function mootToday(world: WorldState, content: EngineContent, kind: string): boolean {
  const m = content.colony.moot;
  const on = kind === 'chair' ? (m.on + m.chair.after) % m.every : m.on;
  return today(world) % m.every === on;
}

/** The day of the next moot (6D Slice 4, the hall page): today while it is not yet held, else
 * the next moot day. */
export function nextMoot(world: WorldState, content: EngineContent): number {
  const m = content.colony.moot;
  const day = today(world);
  const last = lastOf(world, 'moot');
  const held = last?.['day'] === day && last['state'] === 'held';
  const start = held ? day + 1 : day;
  return start + ((((m.on - start) % m.every) + m.every) % m.every);
}

/** The grown-ups living. */
export const grownUps = (world: WorldState, content: EngineContent): EntityRow[] =>
  alive(world).filter((p) => grown(world, content, p));

interface Grudge {
  why: string;
  cites: number[];
  law: string;
}

/** `p`'s grudge that keeps them from the moot: a law they refuse (the first by law order), else
 * bad blood with the elder (a `badBlood` memory about them). */
export function grudgeOf(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
): Grudge | undefined {
  // The elder holds the moot whatever they think of a law (6D review).
  if (p.id === elderOf(world)) return undefined;
  const they = pronouns(p).they;
  for (const def of content.laws.laws) {
    const a = (world.entities['answer'] ?? []).find(
      (x) => x['person'] === p.id && x['law'] === def.id && x['answer'] === 'refuses',
    );
    if (!a) continue;
    const s = settingOf(world, content, def.id);
    const f = factionOf(world, p.id, def.id);
    const stands = f ? `, and stands with ${f['name'] as string}` : '';
    const cites = [a['line'] as number, (f?.['line'] as number | undefined) ?? 0];
    const why = `${they} will not keep the ${def.law} at ${s.name}${stands}`;
    return { why, cites: cites.filter((l) => l > 0), law: def.id };
  }
  const elder = elderOf(world);
  const bad = memoriesOf(world, p.id).find(
    (m) => m['about'] === elder && content.colony.moot.badBlood.includes(m['memory'] as string),
  );
  if (!elder || !bad) return undefined;
  const name = alive(world).find((q) => q.id === elder)?.['name'] as string;
  return { why: `bad blood with ${name}`, cites: [bad['line'] as number], law: '' };
}

/** The law most of `grudges` refuse, if any. */
function mostRefused(grudges: Grudge[]): string {
  const n = new Map<string, number>();
  for (const g of grudges) if (g.law) n.set(g.law, (n.get(g.law) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

/** A fresh moot or chair row of `kind` for today, calling `called`. */
export function addMoot(
  ctx: SystemContext,
  kind: string,
  called: number[],
  more: Record<string, number | string | number[]> = {},
): number {
  const { world, content } = ctx;
  for (const old of mootsOf(world).slice(0, -(content.colony.moot.keep - 1)))
    removeEntity(world, 'moot', old.id);
  return addEntity(world, 'moot', {
    ...{ kind, day: today(world), state: 'called', called, there: [], outside: [] },
    ...{ grudged: [], protest: '', room: hallTiles(world, content).length, line: 0 },
    ...{ law: '', talk: 0, lean: 0, heard: [], said: [], at: 0 },
    ...more,
  });
}

/** At `moot.hour` on a moot day: the grown-ups are called, and those who stay home say why. */
export function callMoot(ctx: SystemContext): void {
  const { world, content } = ctx;
  const people = grownUps(world, content);
  if (!people.length) return;
  const grudges = people.map((p) => ({ p, g: grudgeOf(world, content, p) }));
  const held = grudges.filter((x) => x.g) as { p: EntityRow; g: Grudge }[];
  const protest = held.length * 100 >= content.colony.moot.share * people.length;
  const law = protest ? mostRefused(held.map((x) => x.g)) : '';
  const called = people.filter((p) => protest || !held.some((x) => x.p.id === p.id));
  // A protest cites the grudges it rose from; otherwise each who stays home says why.
  const said = protest
    ? [...new Set(held.flatMap((x) => x.g.cites))].sort((a, b) => a - b)
    : held.map(({ p, g }) =>
        ctx.emit('colony.mootStayed', {
          causes: g.cites,
          actors: [p.id],
          data: { name: p['name'] as string, why: g.why },
        }),
      );
  addMoot(
    ctx,
    'moot',
    called.map((p) => p.id),
    { grudged: held.map((x) => x.p.id), protest: protest ? law || 'elder' : '', said },
  );
}

/** Why someone called did not come, in words. */
function awayWhy(world: WorldState, content: EngineContent, p: EntityRow): string {
  const away = content.colony.moot.away;
  if (isDown(world, p.id)) return openWounds(world, p.id).length ? away['hurt']! : away['sick']!;
  if (p['packed']) return away['afield']!;
  if (p['doing'] === 'moot') return away['moot']!;
  return away[p['doing'] as string] ?? away['else']!;
}

/** One line naming who was called and missed it, and why, citing the moot they missed (V-319). */
function sayAway(ctx: SystemContext, m: EntityRow, came: number[]): void {
  const { world, content } = ctx;
  const missed = alive(world).filter(
    (p) => (m['called'] as number[]).includes(p.id) && !came.includes(p.id),
  );
  if (!missed.length) return;
  ctx.emit('colony.mootAway', {
    causes: [m['line'] as number].filter((l) => l > 0),
    actors: missed.map((p) => p.id),
    data: {
      list: missed.map((p) => `${p['name'] as string}, ${awayWhy(world, content, p)}`).join('; '),
    },
  });
}

const where = (m: EntityRow): string =>
  (m['room'] as number) > 0 ? 'in the hall' : 'round the fire on the green';

/** "; 8 of 9 look to Kolbur", or nothing when the vote is not firm. */
function voteWords(world: WorldState, c: Count | undefined): string {
  if (!c?.firm) return '';
  const name = alive(world).find((p) => p.id === c.best.p.id)?.['name'] as string;
  return `; ${c.best.votes} of ${c.of} look to ${name}`;
}

/** The moot's own line: who came, who stayed and who stood outside, or the protest. */
function mootLine(ctx: SystemContext, m: EntityRow, came: number[], vote: string): number {
  const { world, content } = ctx;
  const outside = (m['outside'] as number[]).length;
  const out = outside ? `, and ${outside} stood outside the door` : '';
  const grudged = (m['grudged'] as number[]).filter((id) => came.includes(id));
  const law = m['protest'] as string;
  const def = law && law !== 'elder' ? lawDef(content, law) : undefined;
  if (def) {
    // A protest against the same law is an alert at most once in `again` days (V-391).
    const last = ctx.state[`protest:${law}`];
    const told =
      last !== undefined && world.tick < last + content.colony.faction.again * TICKS_PER_DAY;
    if (!told) ctx.state[`protest:${law}`] = world.tick;
    return ctx.emit('colony.mootProtest', {
      causes: m['said'] as number[],
      actors: came,
      data: {
        ...{ where: where(m), came: String(came.length), count: String(grudged.length) },
        ...{ law: def.law, setting: settingOf(world, content, law).name, words: `${out}${vote}` },
        told: told ? 'yes' : 'no',
      },
    });
  }
  const stayed = (m['grudged'] as number[]).length - grudged.length;
  const home = stayed ? `, ${stayed} stayed home` : '';
  return ctx.emit('colony.moot', {
    causes: m['said'] as number[],
    actors: came,
    data: { where: where(m), words: `${came.length} came${home}${out}${vote}` },
  });
}

/** Nobody came: a quiet line, and the vote waits, unless there is no elder; then those at home
 * that evening choose. */
function quietMoot(ctx: SystemContext, m: EntityRow): void {
  const { world, content } = ctx;
  const n = (m['grudged'] as number[]).length;
  const why = n ? `: ${n} stayed home over a grudge` : '';
  const home = grownUps(world, content).filter((p) => !p['packed'] && !isDown(world, p.id));
  const choose = !elderOf(world) && home.length > 0;
  const vote = choose
    ? '; those at home chose the elder'
    : '; the choosing of the elder waits a week';
  const line = ctx.emit('colony.mootQuiet', { causes: m['said'] as number[], data: { why, vote } });
  m['line'] = line;
  if (choose) applyVote(ctx, countVote(ctx, home), line);
}

/** Whether someone called is still walking to the moot or chair. */
export const walking = (world: WorldState, m: EntityRow): boolean =>
  alive(world).some(
    (p) =>
      (m['called'] as number[]).includes(p.id) &&
      p['doing'] === 'moot' &&
      (p['path'] as number[]).length > 0,
  );

/** `moot.hours` after the call, or up to `moot.wait` hours later while someone called is still
 * on the way: the moot is held among those who came. */
export function holdMoot(ctx: SystemContext, hour: number): void {
  const { world, content } = ctx;
  const m = lastOf(world, 'moot');
  if (!m || m['state'] !== 'called' || m['day'] !== today(world)) return;
  const last = content.colony.moot.hour + content.colony.moot.hours + content.colony.moot.wait;
  if (hour < last && walking(world, m)) return;
  m['state'] = 'held';
  m['at'] = world.tick;
  const living = new Set(alive(world).map((p) => p.id));
  const came = cameTo(m).filter((id) => living.has(id));
  if (!came.length) {
    quietMoot(ctx, m);
    sayAway(ctx, m, came);
    return;
  }
  const voters = alive(world).filter((p) => came.includes(p.id));
  const count = countVote(ctx, voters);
  const line = mootLine(ctx, m, came, voteWords(world, count));
  m['line'] = line;
  sayAway(ctx, m, came);
  applyVote(ctx, count, line);
  speakPetitions(ctx, m, line);
  const before = mootsOf(world)
    .filter((x) => x['kind'] === 'moot' && x['state'] === 'held' && x.id !== m.id)
    .at(-1);
  const since = before
    ? (before['at'] as number)
    : world.tick - content.colony.moot.every * TICKS_PER_DAY;
  talkOver(ctx, m, voters, line, since);
  slackSeason(ctx, line);
}

/** Lists names for a line. */
export const namesOf = (world: WorldState, ids: readonly number[]): string =>
  list(
    alive(world)
      .filter((p) => ids.includes(p.id))
      .map((p) => p['name'] as string),
  );
