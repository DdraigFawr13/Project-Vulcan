// Work (P2.4): nobody is told what to do (V-015). In working hours a free person looks at what
// the colony wants and takes something up themselves, in their own priority order; each kind of
// work is a row of the job table (jobtable.ts), which says how it is taken up and how a minute of
// it goes. Taking up work is a line.
import { needOf } from '../needs/index.ts';
import type { EntityRow } from '../core/index.ts';
import { loadOf } from '../goods/index.ts';
import { isDark, lit } from '../lamp/index.ts';
import { afterDusk, workableInDark } from './dusk.ts';
import {
  childJobs,
  deliver,
  jobsInOrder,
  levelOf,
  lineOf,
  spotOf,
  stormFirst,
  takeUpHauling,
} from '../band/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { askLevel, takeUpChange, hearthFirst } from '../crafts/index.ts';
import { draughtFirst, nursing } from '../care/index.ts';
import { endHunt, herding } from '../herding/index.ts';
import { takeUpMarked } from '../land/index.ts';
import { takeUpHelping, takeUpLessons } from '../teach/index.ts';
import { takeUpRite } from '../rite/index.ts';
import { knackHand } from '../gift/index.ts';
import { JOBS } from './jobtable.ts';

const rowOf = (p: EntityRow) => JOBS[p['job'] as string];

/** A knack (P7 Slice 1, gift `knackHand`): the minute just worked goes again, so the work runs at
 * twice the pace, while they are still at it. Always true: a minute was worked. */
function twice(ctx: SystemContext, p: EntityRow, again: () => unknown, target = false): true {
  const still = p['doing'] === 'work' && (!target || (p['target'] as number) >= 0);
  if (still && knackHand(ctx, p)) again();
  return true;
}

/** The work in hand goes on: herding's dusk and dawn jobs, a walk to work, the job table's minute
 * of the work they are at (in the work hours, by the light it needs: outdoor work stops at dusk,
 * the finer trades need a candle in their room, P5.13), then nursing. */
function inHand(ctx: SystemContext, p: EntityRow, hours: boolean): boolean {
  const can = (job: string) => hours && lit(ctx, p, job);
  // P5.4a: hunting and fishing end at dusk, wherever they have got to.
  if ((p['job'] === 'hunt' || p['job'] === 'fish') && !can(p['job'])) {
    endHunt(p);
    p['path'] = [];
  }
  if (herding(ctx, p, hours)) return twice(ctx, p, () => herding(ctx, p, hours));
  if (p['doing'] === 'work' && (p['path'] as number[]).length > 0) return true;
  const row = rowOf(p);
  if (row?.work && (row.always || can(p['job'] as string)) && row.work(ctx, p))
    return twice(ctx, p, () => row.work!(ctx, p));
  return nursing(ctx, p, hours);
}

/** A load in hand goes to a store, unless the work keeps it till morning (`holds`), as does a
 * sinker the shaft's ladder out of hours; undefined when there is no load to see to. */
function carryIn(ctx: SystemContext, p: EntityRow, hours: boolean): boolean | undefined {
  const load = loadOf(ctx.world, p.id);
  if (!load) return undefined;
  if (!hours && p['job'] === 'mine' && p['task'] === 'sink') return false;
  if (rowOf(p)?.holds) return undefined;
  p['job'] = 'haul';
  deliver(ctx, p, load);
  return true;
}

/** Under its seek line, recreation beats taking up new work (P2.2: the mind lets them relax), as
 * does the wait after finding none. */
function freeForNew(ctx: SystemContext, p: EntityRow): boolean {
  const fun = needOf(ctx.world, p.id, 'recreation');
  const seek = lineOf(ctx, p, 'recreation');
  if (fun && (fun['value'] as number) < seek) return false;
  return ctx.world.tick >= (p['next'] as number);
}

/** One minute of work for someone free; false when there is nothing for them to do. */
export function working(ctx: SystemContext, p: EntityRow, hours: boolean): boolean {
  if (inHand(ctx, p, hours)) return true;
  const carried = carryIn(ctx, p, hours);
  if (carried !== undefined) return carried;
  if (!hours) return false;
  // After dusk only work that can be done in the dark or by light is taken up (P5.13).
  if (isDark(ctx.content, ctx.world.tick) && spotOf(p).z === 0) return afterDusk(ctx, p, takeUp);
  // By daylight, a minute at the tree, boulder, bush or load they chose.
  const row = rowOf(p);
  if (row?.atTarget && (p['target'] as number) >= 0 && row.atTarget(ctx, p))
    return twice(ctx, p, () => row.atTarget!(ctx, p), true);
  return freeForNew(ctx, p) && takeUp(ctx, p);
}

/** By daylight before other work: a weather-caller's call or a Gifted pair's day at the stone
 * circle (engine rite), then the schoolroom's lessons. */
const outings = (ctx: SystemContext, p: EntityRow): boolean =>
  takeUpRite(ctx, p) || takeUpLessons(ctx, p);

/** Chooses new work: a test-mode marked tree, a draught to give, then changing clothes
 * (trades.ts), then the Work sheet's kinds in their priority order (priority.ts), a cold room's
 * hearth first; after dusk only work the dark or a light allows (dusk.ts). */
function takeUp(ctx: SystemContext, p: EntityRow, dark = false): boolean {
  const { world, content } = ctx;
  // A child (P6.1) helps only at the kinds family.json allows, and the youngest not at all.
  const small = childJobs(world, content, p);
  // The weather-caller's call and a Gifted pair's day at the stone circle (P7 Slice 7), then
  // lessons at the schoolroom (V-189 q7): the teacher and children of school age, by daylight.
  if (!dark && outings(ctx, p)) return true;
  if (small && !small.length) return idle(ctx, p, small);
  if (!dark && firsts(ctx, p, small)) return true;
  for (const job of kindsFor(ctx, p, small)) {
    if (dark && !workableInDark(ctx, job)) continue;
    const before = p['took'];
    if (JOBS[job]?.takeUp?.(ctx, p)) return true;
    // Taken up (a line said) and stopped at once: look again later, not at the next kind.
    if (p['took'] !== before) break;
  }
  // Nothing else to do: carry in the food past its plate that would spoil out there (outdoor
  // work, so not after dusk).
  if (!dark && mayDo(small, 'haul') && takeUpHauling(ctx, p, true)) return true;
  return idle(ctx, p, small);
}

/** Before the Work sheet: a test-mode marked tree, a draught to give, changing clothes, then (a
 * grown apprentice, V-189) working beside their master. */
const firsts = (ctx: SystemContext, p: EntityRow, small: readonly string[] | undefined): boolean =>
  takeUpMarked(ctx, p, false) ||
  draughtFirst(ctx, p) ||
  takeUpChange(ctx, p) ||
  (!small && takeUpHelping(ctx, p));

/** The Work sheet's kinds in their order, a cold room's hearth first; a child's only those allowed. */
function kindsFor(
  ctx: SystemContext,
  p: EntityRow,
  small: readonly string[] | undefined,
): string[] {
  const kinds = stormFirst(ctx, p, hearthFirst(ctx, p, jobsInOrder(ctx.world, ctx.content, p)));
  return withAsks(ctx, p, kinds).filter((k) => mayDo(small, k));
}

/** A taken-up ask (6C Slice 3) goes in a grown-up's order at the colony's priority for it, before
 * their own kinds at that level. */
function withAsks(ctx: SystemContext, p: EntityRow, kinds: string[]): string[] {
  const level = askLevel(ctx);
  if (level === undefined) return kinds;
  const at = kinds.findIndex((k) => levelOf(ctx.world, ctx.content, p.id, k) >= level);
  return at < 0 ? [...kinds, 'ask'] : [...kinds.slice(0, at), 'ask', ...kinds.slice(at)];
}

/** Whether a child's allowed kinds (none for an adult) hold `job`. */
const mayDo = (small: readonly string[] | undefined, job: string): boolean =>
  !small || small.includes(job);

/** Nothing taken up: look again `work.look.again` minutes later, a child `look.child` (speed
 * pass part 2: a child at play stays within sight of a grown-up who moves off). */
function idle(ctx: SystemContext, p: EntityRow, small: readonly string[] | undefined): boolean {
  const look = ctx.content.work.look;
  p['job'] = '';
  p['target'] = -1;
  p['next'] = ctx.world.tick + (small ? look.child : look.again);
  return false;
}
