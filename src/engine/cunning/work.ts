// A spell of work beside a place (the still, the forge, an aura spot): walk there, then count the
// minutes down. Shared by the still and enchanting, both worked through the gift row.
import type { EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { goBeside, spotOf } from '../band/index.ts';

type At = { x: number; y: number; z: number };

/** Ends the piece of work: the person is free for the next. */
export const stopWork = (p: EntityRow): false => {
  Object.assign(p, { job: '', what: '', target: -1, work: 0, make: '' });
  return false;
};

/** A minute toward work `minutes()` long beside `at`: 'go' while walking, 'work' while at it,
 * 'done' on its last minute, 'lost' when there is no way there. */
export function besideWork(
  ctx: SystemContext,
  p: EntityRow,
  at: At,
  minutes: () => number,
): 'go' | 'work' | 'done' | 'lost' {
  if ((p['path'] as number[]).length) return 'go';
  const here = spotOf(p);
  if (here.z !== at.z || Math.abs(here.x - at.x) + Math.abs(here.y - at.y) !== 1)
    return goBeside(ctx, p, at.x, at.y, at.z) ? 'go' : 'lost';
  if ((p['work'] as number) < 0) p['work'] = minutes();
  p['work'] = (p['work'] as number) - 1;
  return (p['work'] as number) > 0 ? 'work' : 'done';
}
