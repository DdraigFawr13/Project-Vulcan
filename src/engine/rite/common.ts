// What the circle trip and the weather-caller's call share: the job they go out on, the finished
// stone circle and the walk to it.
import { TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { goBeside, walkTo } from '../band/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The job both are worked on (people `jobtable.ts`), and what it went to. */
export const RITE = 'rite';
export const CALL = 'call';
export const TRIP = 'trip';

export const dayOf = (tick: number): number => Math.floor(tick / TICKS_PER_DAY);

/** The finished stone circle (one a valley), if any. */
export const finishedCircle = (world: WorldState): EntityRow | undefined =>
  (world.entities['bigwork'] ?? []).find((w) => w['kind'] === 'circle' && w['state'] === 'done');

/** Sets off for the middle of circle `c`: true while a way there was found. */
export function toCircle(ctx: SystemContext, p: EntityRow, c: EntityRow): boolean {
  const x = (c['x'] as number) + Math.floor((c['w'] as number) / 2);
  const y = (c['y'] as number) + Math.floor((c['h'] as number) / 2);
  return walkTo(ctx, p, { x, y, z: 0 }) || goBeside(ctx, p, x, y, 0);
}

/** Ends the outing: the person is free for the next work. */
export const stopRite = (p: EntityRow): false => {
  Object.assign(p, { job: '', what: '', target: -1, work: 0 });
  return false;
};
