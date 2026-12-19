// Each town path's own test (6E Slice 6, V-321 q1 to q3 and "the other tests"), read on a season's
// first day from the signs (signs.ts), the laws and the living. A met test gives the words its
// line fills and the lines it cites; the feud also names its two houses (`a`, `b`).
import {
  TICKS_PER_DAY,
  type EngineContent,
  type TownPathDef,
  type WorldState,
} from '../core/index.ts';
import { householdOf } from '../build/index.ts';
import { openPaths } from '../dark/index.ts';
import { alive, personName, personOf } from '../entity/index.ts';
import { lawDef, lawRow, settingOf } from '../law/index.ts';
import { countSince, signsSince } from './signs.ts';
import { worldTest } from './world.ts';

export interface Met {
  words: Record<string, string | number>;
  causes: number[];
  a?: number;
  b?: number;
  /** Who stands behind it, for `behind: 'actors'` (who saw, who agreed). */
  ids?: readonly number[];
}

export interface Span {
  season: number;
  year: number;
}

/** A season's and a year's length in ticks. */
export function spanOf(content: EngineContent): Span {
  const { daysPerMonth, monthsPerYear, seasons } = content.calendar;
  const year = daysPerMonth * monthsPerYear * TICKS_PER_DAY;
  return { season: year / seasons.length, year };
}

/** The law's setting index, and the tick it was last set (0: never, it stands at its start). */
export function lawNow(world: WorldState, content: EngineContent, law: string) {
  const def = lawDef(content, law)!;
  const s = settingOf(world, content, law);
  const row = lawRow(world, law);
  const idx = (id: string | undefined) => def.settings.findIndex((x) => x.id === id);
  return { def, s, at: idx(s.id), idx, since: (row?.['changed'] as number) ?? 0, row };
}

/** The hard town: the law at `from` or harsher a year, and a faction asked it softer that year. */
function hard(
  world: WorldState,
  content: EngineContent,
  d: TownPathDef,
  sp: Span,
): Met | undefined {
  const law = lawNow(world, content, d.law!);
  if (law.at < law.idx(d.from) || world.tick - law.since < sp.year) return undefined;
  const asked = signsSince(world, 'faction', world.tick - sp.year)
    .filter((r) => r['what'] === d.law && r['n'] === 1)
    .at(-1);
  if (!asked) return undefined;
  return {
    words: { setting: law.s.name, faction: asked['name'] as string },
    causes: [law.row?.['line'] as number, asked['line'] as number],
  };
}

/** The lawless town: `n` takings this season, and the law at `at` a season after a trouble asked
 * it harder. */
function lawless(world: WorldState, content: EngineContent, d: TownPathDef, sp: Span) {
  const law = lawNow(world, content, d.law!);
  const takes = signsSince(world, 'take', world.tick - sp.season);
  if (law.s.id !== d.at || takes.length < d.n!) return undefined;
  const asked = signsSince(world, 'trouble', world.tick - sp.year).filter(
    (r) =>
      String(r['what']).startsWith(`${d.trouble}:${d.law}:`) &&
      (r['at'] as number) <= world.tick - sp.season &&
      (r['at'] as number) >= law.since,
  )[0];
  if (!asked) return undefined;
  const t = content.colony.troubles.kinds.find((k) => k.id === d.trouble);
  return {
    words: { n: takes.length, trouble: t?.name ?? d.trouble! },
    causes: [asked['line'] as number, takes.at(-1)!['line'] as number],
  };
}

/** The tight-fisted town: `n` strangers came this year and none stayed, while a `path` is walked
 * or a trouble asked the law `to`. */
function tight(world: WorldState, d: TownPathDef, sp: Span) {
  const from = world.tick - sp.year;
  const came = signsSince(world, 'came', from);
  const n = countSince(world, 'came', from);
  if (n < d.n! || countSince(world, 'stayed', from) > 0) return undefined;
  const walked = openPaths(world).find((r) => r['path'] === d.path);
  const asked = signsSince(world, 'trouble', from).find(
    (r) => r['what'] === `${d.trouble}:${d.law}:${d.to}`,
  );
  const why = walked
    ? {
        while: `while ${personName(world, walked['person'], 'someone')} hoards`,
        line: walked['line'],
      }
    : asked && { while: `while hunger asks the Strangers law closed`, line: asked['line'] };
  if (!why) return undefined;
  return {
    words: { n, while: why.while },
    causes: [why.line as number, came.at(-1)!['line'] as number],
  };
}

const livingOf = (world: WorldState, ids: number[]) =>
  ids.filter((id) => personOf(world, id)?.['status'] === 'alive');

/** The two houses of a feud between `a` and `b`, living, if they stand apart. */
export function housesOf(
  world: WorldState,
  a: number,
  b: number,
): [number[], number[]] | undefined {
  const ha = livingOf(world, householdOf(world, a));
  const hb = livingOf(world, householdOf(world, b));
  if (!ha.length || !hb.length || ha.some((id) => hb.includes(id))) return undefined;
  return [ha, hb];
}

/** Blows between the two houses since `from`. */
export function blowsOf(world: WorldState, h: [number[], number[]], from: number) {
  const side = (id: unknown) =>
    h[0].includes(id as number) ? 1 : h[1].includes(id as number) ? 2 : 0;
  return signsSince(world, 'brawl', from).filter((r) => side(r['a']) * side(r['b']) === 2);
}

/** The feuding town: a feud turning point this year between two living houses, and `n` blows
 * between them. */
function feud(world: WorldState, _c: EngineContent, d: TownPathDef, sp: Span): Met | undefined {
  const from = world.tick - sp.year;
  const f = signsSince(world, 'feud', from).at(-1);
  const h = f && housesOf(world, f['a'] as number, f['b'] as number);
  if (!f || !h) return undefined;
  const blows = blowsOf(world, h, from);
  if (blows.length < d.n!) return undefined;
  const [a, b] = [f['a'] as number, f['b'] as number];
  return {
    words: {
      a: personName(world, a, 'someone'),
      b: personName(world, b, 'someone'),
      n: blows.length,
    },
    causes: [f['line'] as number, blows.at(-1)!['line'] as number],
    a,
    b,
  };
}

/** The emptying town: a peak of `n`, a `share` per cent fewer now, more gone (left, fled or
 * dead) than stayed this year. State `peak`: the most ever living. */
function emptying(world: WorldState, d: TownPathDef, sp: Span, peak: number): Met | undefined {
  const now = alive(world).length;
  const from = world.tick - sp.year;
  // The dead count as gone (V-370 q2): a town emptied by hunger or sickness empties.
  const gone = countSince(world, 'gone', from) + countSince(world, 'dead', from);
  const stayed = countSince(world, 'stayed', from);
  if (peak < d.n! || now * 100 > peak * (100 - d.share!) || gone <= stayed) return undefined;
  const last = [...signsSince(world, 'gone', from), ...signsSince(world, 'dead', from)]
    .sort((x, y) => (x['at'] as number) - (y['at'] as number))
    .at(-1);
  return { words: { gone, stayed, now, peak }, causes: last ? [last['line'] as number] : [] };
}

/** Whether `d`'s test is met now (state `peak`: the most ever living; part 2's in world.ts). */
export function testOf(
  world: WorldState,
  content: EngineContent,
  d: TownPathDef,
  st: Record<string, number>,
): Met | undefined {
  const sp = spanOf(content);
  if (d.test === 'hard') return hard(world, content, d, sp);
  if (d.test === 'lawless') return lawless(world, content, d, sp);
  if (d.test === 'tight') return tight(world, d, sp);
  if (d.test === 'feud') return feud(world, content, d, sp);
  if (d.test === 'emptying') return emptying(world, d, sp, st['peak'] ?? 0);
  return worldTest(world, content, d, st);
}
