// When a dragon stirs (V-439 q3): its first visit is booked, not drawn (the second autumn, or the
// autumn of the year it wakes), and each later one follows the last answer. A visit due waits out a
// quiet spell and the breather after a death, and never begins by night. It wakes, sleeps again and
// dies of age in the years the world's record sets.
import {
  clockAt,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type RngStream,
} from '../core/index.ts';
import { addEntity, alive } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { dragonNear } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { bookThreat, breatherOf, calmNow } from '../story/index.ts';
import { fill, dragonWay } from './tables.ts';

const yearTicks = (content: EngineContent): number =>
  content.calendar.daysPerMonth * content.calendar.monthsPerYear * TICKS_PER_DAY;

/** The first tick of the valley's year `year` (its first is 1). */
const yearStart = (content: EngineContent, year: number): number =>
  Math.max(0, year - 1) * yearTicks(content);

/** The booked day in the valley's year `year`: once the harvest is in. */
export function bookedIn(content: EngineContent, year: number): number {
  const { month, day } = content.dragon.first;
  const months = content.calendar.monthNames.indexOf(month);
  const days = months * content.calendar.daysPerMonth + day - 1;
  return yearStart(content, year) + days * TICKS_PER_DAY;
}

/** The valley's year for a year of the world's record. */
const here = (content: EngineContent, year: number): number => year - content.region.world.years;

/** At the world's beginning: the dragon whose range reaches the valley, if one does, with the lines
 * of the record that name it. */
export function settleNear(ctx: SystemContext): void {
  const { world, content } = ctx;
  const n = dragonNear(world.seed, content);
  if (!n) return;
  const w = content.dragon.words;
  const record = n.record.map((text) =>
    ctx.emit('dragon.record', { causes: [world.begunEvent], data: { text } }),
  );
  const wakes = n.wakes ? here(content, n.wakes) : 0;
  const near = ctx.emit('dragon.near', {
    causes: record.length ? record : [world.begunEvent],
    data: {
      ...{ name: n.name, lair: n.lair, days: n.days, dir: n.dir },
      now: fill(w[wakes ? 'asleep' : 'awake']!, { year: String(wakes) }),
    },
  });
  addEntity(world, 'dragon', {
    ...{ name: n.name, temper: n.temper, lair: n.lair, days: n.days, dir: n.dir, near },
    ...{ told: n.told, dies: yearStart(content, here(content, n.dies)) },
    ...{ wakes: wakes && yearStart(content, wakes) },
    sleeps: n.sleeps && yearStart(content, here(content, n.sleeps)),
    state: wakes ? 'asleep' : 'away',
    next: bookedIn(content, Math.max(content.dragon.first.year, wakes)),
    ...NOWHERE,
    ...{ passed: 0, visits: 0, last: near },
  });
}

/** The fields of a visit, with none under way. */
export const NOWHERE = {
  ...{ x: -1, y: -1, z: 0, path: [], hx: 0, hy: 0, hurt: '', came: 0, at: 0, gx: 0, gy: 0 },
  ...{ ask: 0, act: 0, food: 0, beasts: 0, fine: '', ofFood: 0, ofBeasts: 0, ofFine: 0, order: 0 },
};

/** A drawn span of years in ticks. */
const span = (content: EngineContent, rng: RngStream, years: readonly number[]): number =>
  rng.between(years[0]!, years[1]!) * yearTicks(content);

/** Hourly, away or asleep: it wakes, sleeps again, or dies of age. */
export function agePass(ctx: SystemContext, d: EntityRow): void {
  const { world, content } = ctx;
  const { tick } = world;
  const say = (type: string) =>
    ctx.emit(type, {
      causes: [d['last'] as number],
      data: { name: d['name'] as string, lair: d['lair'] as string },
    });
  if (tick >= (d['dies'] as number)) {
    Object.assign(d, { state: 'dead', last: say('dragon.died') });
    return;
  }
  const temper = content.dragons.tempers.find((t) => t.id === d['temper'])!;
  if (d['state'] === 'asleep') {
    if (tick < (d['wakes'] as number)) return;
    const year = clockAt(tick, content.calendar).year;
    const sleeps = temper.wake ? tick + span(content, ctx.rng(), temper.wake) : 0;
    const next = Math.max(bookedIn(content, year), tick);
    Object.assign(d, { state: 'away', wakes: 0, sleeps, next, last: say('dragon.woke') });
    return;
  }
  // One awake when the valley was settled, of a kind that sleeps again: drawn once.
  if (temper.wake && !d['sleeps']) d['sleeps'] = tick + span(content, ctx.rng(), temper.wake);
  if (!d['sleeps'] || tick < (d['sleeps'] as number)) return;
  const wakes = tick + span(content, ctx.rng(), temper.sleep ?? temper.wake!);
  Object.assign(d, { state: 'asleep', sleeps: 0, wakes, last: say('dragon.slept') });
}

/** The first autumn it passes far off, once: one line, no harm. */
export function passBy(ctx: SystemContext, d: EntityRow): void {
  const { world, content } = ctx;
  if (d['passed'] || d['visits'] || world.tick < bookedIn(content, 1)) return;
  d['passed'] = 1;
  // One that woke later is never seen passing: its first visit is that autumn.
  if (world.tick >= bookedIn(content, 1) + TICKS_PER_DAY) return;
  d['last'] = ctx.emit('dragon.passed', {
    causes: [d['near'] as number],
    data: { name: d['name'] as string, lair: d['lair'] as string, dir: d['dir'] as string },
  });
}

/** Whether a visit begins this hour: booked, by day, in no quiet spell and past the breather, with
 * someone grown to answer it. */
export function visitDue({ world, content }: SystemContext, d: EntityRow): boolean {
  if (d['state'] !== 'away' || world.tick < (d['next'] as number)) return false;
  const { hour } = clockAt(world.tick, content.calendar);
  const { from, to } = content.dragon.hours;
  if (hour < from || hour > to) return false;
  if (!calmNow(world, content) || breatherOf(world, content) <= 0) return false;
  return alive(world).some((p) => grown(world, content, p));
}

/** The visit takes its place on the storyteller's one clock. */
export function onTheClock(ctx: SystemContext, d: EntityRow): void {
  bookThreat(ctx.world, { kind: 'dragon', record: d['told'] as string, line: d['near'] as number });
}

/** Books the next visit after this one ended `how`. */
export function bookNext(ctx: SystemContext, d: EntityRow, how: 'paid' | 'unpaid' | 'hurt'): void {
  const { vary } = ctx.content.dragon;
  const days = dragonWay(ctx.content, d)[how];
  const ticks = Math.floor((days * TICKS_PER_DAY * (100 + ctx.rng().between(-vary, vary))) / 100);
  d['next'] = ctx.world.tick + ticks;
}
