// Folding alerts to one a day (8P Slice 1, V-391): of the lines of one kind on a game day, the
// first is the alert (`fold: 'first'`, events.json `notable`) and the rest are ledger lines only
// (`'more'`). The day is kept in the emitting system's own state, under `fold:<key>`.
import { TICKS_PER_DAY } from '../core/index.ts';

export type Fold = 'first' | 'more';

/** Whether a line of kind `key` is today's first; marks today told. */
export function foldOf(
  ctx: { state: Record<string, number>; world: { tick: number } },
  key: string,
): Fold {
  const day = Math.floor(ctx.world.tick / TICKS_PER_DAY) + 1;
  if (ctx.state[`fold:${key}`] === day) return 'more';
  ctx.state[`fold:${key}`] = day;
  return 'first';
}
