// Part 2's town paths (6E Slice 6 part 2, V-321 "the other tests", V-332): the cult town (a cult
// holds `share` per cent of the grown-ups), the pilgrim town (a prophecy came true this year), the
// witch-hunt (the moot agreed an accusation in each of the last `n` seasons) and the free valley
// (the Lord law at `at` a year, or an outlaws' camp let stand a season once found); how each ends;
// and a known killer left unpunished, which the lord holds against the valley.
import type { EngineContent, EntityRow, TownPathDef, WorldState } from '../core/index.ts';
import { alive, personName, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { creedsOf, faithOf } from '../faith/index.ts';
import { liveCamp } from '../outlaw/index.ts';
import { signsSince } from './signs.ts';
import { lawNow, spanOf, type Met } from './tests.ts';

type State = Record<string, number>;

const grownUps = (world: WorldState, content: EngineContent): EntityRow[] =>
  alive(world).filter((p) => grown(world, content, p));

/** The living grown-ups who hold creed `id`. */
export const holdersOf = (world: WorldState, content: EngineContent, id: number): EntityRow[] =>
  grownUps(world, content).filter((p) => faithOf(world, p.id)?.['creed'] === id);

/** The cult town: the cult with the most faithful, holding `share` per cent of the grown-ups. */
function cult(world: WorldState, content: EngineContent, d: TownPathDef): Met | undefined {
  const of = grownUps(world, content).length;
  const best = creedsOf(world)
    .filter((c) => c['cult'] && c['priest'])
    .map((c) => ({ c, n: holdersOf(world, content, c.id).length }))
    .sort((x, y) => y.n - x.n || x.c.id - y.c.id)[0];
  if (!best || !of || best.n * 100 < d.share! * of) return undefined;
  const name = personName(world, best.c['priest'] as number, 'someone');
  return {
    words: { n: best.n, of, sect: best.c['name'] as string, name },
    causes: [best.c['line'] as number],
    a: best.c.id,
  };
}

/** The pilgrim town: the last prophecy come true this year (`a` its prophet). */
function pilgrim(world: WorldState, sp: { year: number }): Met | undefined {
  const s = signsSince(world, 'foretold', world.tick - sp.year).at(-1);
  if (!s) return undefined;
  return {
    words: { name: s['name'] as string, what: s['what'] as string },
    causes: [s['line'] as number],
    a: s['a'] as number,
    ids: s['ids'] as number[],
  };
}

/** Agreed accusations since `from`. */
const agreedSince = (world: WorldState, from: number): EntityRow[] =>
  signsSince(world, 'accused', from)
    .filter((r) => r['n'] === 1)
    .sort((x, y) => (x['at'] as number) - (y['at'] as number));

/** The witch-hunt: an agreed accusation in each of the last `n` seasons. */
function witch(world: WorldState, d: TownPathDef, season: number): Met | undefined {
  const all = agreedSince(world, world.tick - d.n! * season);
  for (let k = 0; k < d.n!; k++) {
    const [from, to] = [world.tick - (k + 1) * season, world.tick - k * season];
    if (!all.some((r) => (r['at'] as number) >= from && (r['at'] as number) < to)) return undefined;
  }
  const last = all.at(-1)!;
  return {
    words: { name: last['name'] as string },
    causes: [last['line'] as number, all[0]!['line'] as number],
    ids: [...new Set(all.flatMap((r) => r['ids'] as number[]))],
  };
}

/** Why the valley is free now: the Lord law at `at` a year, else a camp found a season ago and
 * still lived in (state `campAt`: the tick it was found). */
function freeWhy(world: WorldState, content: EngineContent, d: TownPathDef, st: State) {
  const sp = spanOf(content);
  const law = lawNow(world, content, d.law!);
  if (law.s.id === d.at && world.tick - law.since >= sp.year)
    return { kind: 'law', words: { setting: law.s.name }, cite: law.row?.['line'] as number };
  const camp = liveCamp(world);
  if (camp?.['known'] && world.tick - (st['campAt'] ?? world.tick) >= sp.season)
    return {
      kind: 'camp',
      words: { where: camp['where'] as string },
      cite: camp['known'] as number,
    };
  return undefined;
}

function free(world: WorldState, content: EngineContent, d: TownPathDef, st: State) {
  const w = freeWhy(world, content, d, st);
  if (!w) return undefined;
  const why = (d.whys?.[w.kind] ?? '').replace(/\{(\w+)\}/g, (_, k: string) => {
    const words: Record<string, string> = w.words;
    return words[k] ?? '';
  });
  return { words: { why }, causes: [w.cite] };
}

/** Whether part 2's `d` is met now (undefined when `d` is not one of them, or not met). */
export function worldTest(
  world: WorldState,
  content: EngineContent,
  d: TownPathDef,
  st: State,
): Met | undefined {
  const sp = spanOf(content);
  if (d.test === 'cult') return cult(world, content, d);
  if (d.test === 'pilgrim') return pilgrim(world, sp);
  if (d.test === 'witch') return witch(world, d, sp.season);
  if (d.test === 'free') return free(world, content, d, st);
  return undefined;
}

/** How part 2's `d` ends now, if it does. */
export function worldEnd(world: WorldState, content: EngineContent, d: TownPathDef, st: State) {
  const sp = spanOf(content);
  const none = { words: {}, causes: [] as number[] };
  if (d.test === 'cult') {
    const c = creedsOf(world).find((x) => x.id === st['a']);
    const words = { sect: (c?.['name'] as string) ?? '' };
    if (!c?.['priest']) return { kind: 'scattered', words, causes: [] };
    const n = holdersOf(world, content, c.id).length;
    const few = n * 200 < d.share! * grownUps(world, content).length;
    return few ? { kind: 'few', words, causes: [] } : undefined;
  }
  if (d.test === 'pilgrim') {
    const quiet = world.tick - st['since']! >= sp.year;
    const none2 = !signsSince(world, 'foretold', world.tick - sp.year).length;
    return quiet && none2 ? { kind: 'quiet', ...none } : undefined;
  }
  if (d.test === 'witch')
    return agreedSince(world, world.tick - sp.season).length
      ? undefined
      : { kind: 'quiet', ...none };
  if (freeWhy(world, content, d, st)) return undefined;
  const law = lawNow(world, content, d.law!);
  return { kind: 'over', words: { setting: law.s.name }, causes: [law.row?.['line'] as number] };
}

/** A killing a season old or more whose killer still lives here and has not been sentenced since:
 * its line and the killer, else 0s (kept as state `unpunished` and `killer`, which the lord's visit
 * reads as data). */
export function unpunishedOf(world: WorldState, content: EngineContent) {
  const { season } = spanOf(content);
  const punished = signsSince(world, 'punished', 0);
  const k = signsSince(world, 'killed', 0).find(
    (r) =>
      (r['at'] as number) <= world.tick - season &&
      personOf(world, r['a'])?.['status'] === 'alive' &&
      !punished.some((x) => x['a'] === r['a'] && (x['at'] as number) >= (r['at'] as number)),
  );
  return { unpunished: (k?.['line'] as number) ?? 0, killer: (k?.['a'] as number) ?? 0 };
}
