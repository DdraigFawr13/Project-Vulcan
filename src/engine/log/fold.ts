// Folding alerts to one a day (8P Slice 1, V-391): of the lines of one kind on a game day, the
// first is the alert (`fold: 'first'`, events.json `notable`) and the rest are ledger lines only
// (`'more'`). An empty larder folds to one a week while it lasts (`FOOD_FOLD`, V-426). The day is kept in the emitting system's own state, under `fold:<key>`.
import { TICKS_PER_DAY } from '../core/index.ts';

export type Fold = 'first' | 'more';

/** Days between alerts that the food ran out or seed was eaten, while they go on. */
export const FOOD_FOLD = 7;

/** Whether a line of kind `key` is the first in `days` days (today's, when left out); marks the
 * day told when it is. */
export function foldOf(
  ctx: { state: Record<string, number>; world: { tick: number } },
  key: string,
  days = 1,
): Fold {
  const day = Math.floor(ctx.world.tick / TICKS_PER_DAY) + 1;
  const last = ctx.state[`fold:${key}`];
  if (last && day - last < days) return 'more';
  ctx.state[`fold:${key}`] = day;
  return 'first';
}
