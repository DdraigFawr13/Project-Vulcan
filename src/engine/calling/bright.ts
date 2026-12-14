// The 6U Slice 5 tests (V-282 q6): `lines` summed over more events, counted within the last days
// and easier in a valley known for a lean (the hunter, the healer, the troublemaker); `walked`,
// the most hours on long walks over the last year and `times` the next walker's (the wanderer);
// `path`, walking a dark path now (`not` for none). The wanderer's hours are tallied hourly here
// by season (`walk#<person>@<season>`, the last four seasons kept), only on ground `rise` metres
// above the green ("in the hills", V-318 q3), so a flat valley seldom has one.
import { lower, TICKS_PER_DAY, type CallingTest, type EntityRow } from '../core/index.ts';
import type { EngineContent, WorldState } from '../core/index.ts';
import { alive, pathOf } from '../entity/index.ts';
import { knownLeans } from '../lean/index.ts';
import type { Measure, Seen } from './bar.ts';
import { countOf } from './tally.ts';

const fill = (word: string, n: number | string): string => word.replace('{n}', String(n));

const seasonOf = (world: WorldState, content: EngineContent): number =>
  Math.floor(world.tick / (TICKS_PER_DAY * content.calendar.daysPerMonth * 3));

const RISE = new WeakMap<EngineContent, number>();
/** The `walked` test's height above the green, in metres (0 when it sets none); the content has
 * one `walked` test, the wanderer's. */
function riseOf(content: EngineContent): number {
  let rise = RISE.get(content);
  if (rise === undefined) {
    const bars = content.callings.callings.flatMap((c) => c.stages.flatMap((s) => s.bar));
    rise = bars.find((t) => t.test === 'walked')?.rise ?? 0;
    RISE.set(content, rise);
  }
  return rise;
}

/** Whether `p` stands in the hills: `rise` metres or more above the green (V-318 q3). */
function inHills(world: WorldState, p: EntityRow, rise: number): boolean {
  const map = world.map;
  if (!rise) return true;
  const at = (x: number, y: number) => map.elevation[y * map.width + x] ?? 0;
  return at(p['x'] as number, p['y'] as number) >= at(map.startX, map.startY) + rise;
}

/** Each hour: one more hour for everyone out on a long walk in the hills, by season. */
export function tallyWalks(
  world: WorldState,
  content: EngineContent,
  state: Record<string, number>,
) {
  const season = seasonOf(world, content);
  if (state['walk@'] !== season) forget(state, season);
  const rise = riseOf(content);
  for (const p of alive(world)) {
    if (p['doing'] !== 'pastime' || p['pastime'] !== 'walk') continue;
    if (!inHills(world, p, rise)) continue;
    state[`walk#${p.id}@${season}`] = (state[`walk#${p.id}@${season}`] ?? 0) + 1;
  }
}

/** A new season: every walker's hours of four seasons ago and before are let go. */
function forget(state: Record<string, number>, season: number): void {
  state['walk@'] = season;
  for (const key of Object.keys(state)) {
    const at = key.startsWith('walk#') ? Number(key.slice(key.indexOf('@') + 1)) : season;
    if (at <= season - 4) delete state[key];
  }
}

/** Hours `person` walked over this season and the three before it. */
function hoursOf(s: Seen, person: number): number {
  const season = seasonOf(s.world, s.content);
  let n = 0;
  for (let k = 0; k < 4; k += 1) n += s.state[`walk#${person}@${season - k}`] ?? 0;
  return n;
}

export function walkedTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const mine = hoursOf(s, p.id);
  const next = Math.max(
    0,
    ...alive(s.world)
      .filter((q) => q.id !== p.id)
      .map((q) => hoursOf(s, q.id)),
  );
  const pass = mine >= (t.from ?? 1) && mine >= next * (t.times ?? 1);
  return { pass, score: mine, word: fill(t.word, mine), skill: '', cite: 0 };
}

export function pathTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const row = pathOf(s.world, p.id);
  const name = s.content.callings.callings.find((c) => c.id === row?.['path'])?.name ?? '';
  return { pass: !!row, score: row ? 1 : 0, word: fill(t.word, lower(name)), skill: '', cite: 0 };
}

/** `lines`: of `event` and `events` naming them at `actor`, within `within` days when given;
 * the bar is `easier.from` while the valley is known for `easier.lean`. */
export function linesTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const within = t.within ? { days: t.within, now: s.world.tick } : undefined;
  let n = 0;
  let cite = 0;
  for (const event of [t.event ?? '', ...(t.events ?? [])]) {
    const c = countOf(s.state, event, t.actor ?? 0, p.id, within);
    n += c.n;
    cite = Math.max(cite, c.last);
  }
  const easy = t.easier && knownLeans(s.world).some((l) => l['kind'] === t.easier!.lean);
  const from = easy ? t.easier!.from : (t.from ?? 0);
  return { pass: n >= from, score: n, word: fill(t.word, n), skill: '', cite };
}
