// The teacher's day at the stone circle (P7 Slice 7 part 3, V-354 q2): once the circle is
// finished, one day in works.json `circle.trip` (by the bond's id, so pairs keep their own day) a
// taught Gifted and their pupil both walk out to it in their working hours and spend the rest of
// the day there, where gift `learn.ts` counts each hour of lessons `circle.lessons` times. The
// first of the two to set out gives the line (`circle.trip`), citing the bond and the circle.
import { clockAt, type EntityRow } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import { hoursOf } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { byCircle } from '../entity/index.ts';
import { dayOf, finishedCircle, RITE, stopRite, toCircle, TRIP } from './common.ts';

/** The live gift bond `p` is teacher or pupil in. */
const bondOf = (ctx: SystemContext, p: EntityRow): EntityRow | undefined =>
  (ctx.world.entities['giftbond'] ?? []).find(
    (b) => !b['ended'] && (b['teacher'] === p.id || b['pupil'] === p.id),
  );

/** Whether it is `p`'s working day still (from their hours' start to their end). */
function working(ctx: SystemContext, p: EntityRow): boolean {
  const hour = clockAt(ctx.world.tick, ctx.content.calendar).hour;
  const h = hoursOf(ctx.world, ctx.content, p.id);
  return hour >= h.workFrom && hour < h.workTo;
}

/** On the pair's day, sets out for the circle; true when on the way or there. */
export function takeUpTrip(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content, state } = ctx;
  const c = finishedCircle(world);
  const b = c && bondOf(ctx, p);
  const today = dayOf(world.tick);
  if (!b || (today + b.id) % content.works.circle.trip !== 0) return false;
  if (state[`tripLost#${p.id}`] === today || !working(ctx, p)) return false;
  const teacher = personOf(world, b['teacher']);
  const pupil = personOf(world, b['pupil']);
  if (teacher?.['status'] !== 'alive' || pupil?.['status'] !== 'alive') return false;
  if (state[`trip#${b.id}`] !== today) {
    state[`trip#${b.id}`] = today;
    ctx.emit('circle.trip', {
      causes: [c['ended'] as number, b['line'] as number].filter((l) => l > 0),
      actors: [teacher.id, pupil.id],
      data: { teacher: teacher['name'] as string, pupil: pupil['name'] as string },
    });
  }
  Object.assign(p, { job: RITE, what: TRIP, target: c.id, work: 0 });
  return tripMinute(ctx, p);
}

/** A minute of the day at the circle: walk there, then stay until the working day ends. */
export function tripMinute(ctx: SystemContext, p: EntityRow): boolean {
  const c = finishedCircle(ctx.world);
  if (!c || !working(ctx, p)) return stopRite(p);
  if (byCircle(ctx.world, ctx.content, p) || (p['path'] as number[]).length) return true;
  if (toCircle(ctx, p, c)) return true;
  ctx.state[`tripLost#${p.id}`] = dayOf(ctx.world.tick);
  return stopRite(p);
}
