// The weekly drill (P8 Slice 3 part 2, V-378, V-385): nobody is called to it. On the week's
// `drill.weekday` at `drill.hour`, for `drill.minutes`, those who keep arms under the Militia law
// and are up and about go to the green and drill there, within `drill.near` tiles; each minute on
// the green is a minute of `drill.skill` practised. One `defence.drill` line a drill names who
// came (written by the first to arrive), citing the law's last line. Fighting skill grows only
// from drills and fights (herding fight.ts, raid.ts).
import { cheb, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { people, practise, spotOf, walkTo } from '../band/index.ts';
import { greenOf } from '../build/index.ts';
import { stopFor } from '../health/index.ts';
import { upAndAbout } from '../herding/index.ts';
import { lawRow } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { inMilitia, MILITIA } from './militia.ts';

/** The drill day's number while the drill is on, else -1. */
function drillDay(ctx: SystemContext): number {
  const { world, content } = ctx;
  const d = content.fight.defence.drill;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const minute = world.tick % TICKS_PER_DAY;
  const on =
    day % content.calendar.daysPerWeek === d.weekday &&
    minute >= d.hour * 60 &&
    minute < d.hour * 60 + d.minutes;
  return on ? day : -1;
}

/** Whether `p` would drill now: keeping arms and up and about, not on guard or at a watch fire. */
const drills = (ctx: SystemContext, p: EntityRow): boolean =>
  inMilitia(ctx.world, ctx.content, p) &&
  upAndAbout(ctx, p) &&
  !['guard', 'watch'].includes(p['doing'] as string);

/** The drill's line, once a drill: those who keep arms and are up and about now. */
function drillLine(ctx: SystemContext, day: number): number {
  const { world, state } = ctx;
  if (state['drillDay'] === day) return state['drillLine'] ?? 0;
  const names = people(world)
    .filter((q) => drills(ctx, q))
    .map((q) => q['name'] as string);
  const last = names.pop() ?? '';
  const line = ctx.emit('defence.drill', {
    causes: [(lawRow(world, MILITIA)?.['line'] as number) ?? 0].filter((c) => c > 0),
    data: { names: names.length ? `${names.join(', ')} and ${last}` : last },
  });
  Object.assign(state, { drillDay: day, drillLine: line });
  return line;
}

/** One minute of the drill for `p` (mind.ts): true while `p` drills or goes to it. */
export function drilling(ctx: SystemContext, p: EntityRow): boolean {
  const day = drillDay(ctx);
  if (day < 0 || !drills(ctx, p)) {
    if (p['doing'] === 'drill') p['doing'] = '';
    return false;
  }
  const d = ctx.content.fight.defence.drill;
  const g = greenOf(ctx.world);
  // Whatever they were at is put down for the hour (as at the bell).
  if (p['doing'] !== 'drill') {
    stopFor(ctx, p, false);
    p['path'] = [];
  }
  p['doing'] = 'drill';
  if (cheb(spotOf(p), g) <= d.near && p['z'] === 0) {
    p['path'] = [];
    practise(ctx, p, d.skill, drillLine(ctx, day));
    return true;
  }
  if ((p['path'] as number[]).length) return true;
  if (walkTo(ctx, p, g)) return true;
  p['doing'] = '';
  return false;
}
