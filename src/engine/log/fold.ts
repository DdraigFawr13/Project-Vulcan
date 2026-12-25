// Folding alerts to one a day (8P Slice 1, V-391): of the lines of one kind on a game day, the
// first is the alert (`fold: 'first'`, events.json `notable`) and the rest are ledger lines only
// (`'more'`). Food running out alerts at most once in seven days, even if some came in between
// (`FOOD_FOLD`, V-426). The day is kept in the emitting system's own state, under `fold:<key>`.
import { TICKS_PER_DAY, type SimEvent } from '../core/index.ts';

export type Fold = 'first' | 'more';

/** Days between alerts that the food ran out, and between alerts that seed was eaten. */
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

/** Thefts, brawls and punishments: the lines that share one alert a day (8P review q4). */
export const LAWLESS: ReadonlySet<string> = new Set([
  ...['defy.robbed', 'defy.caught', 'defy.poached', 'defy.hidTithe', 'defy.brawled'],
  ...['defy.punished', 'defy.unpunished', 'defy.fled', 'defy.ropeRefused', 'tavern.brawled'],
]);

/** Whether a lawless line written now is the day's first. Several systems write them, so it is read
 * from the ledger's own day, never kept in one system's state. */
export function lawlessFold({ log, tick }: { log: readonly SimEvent[]; tick: number }): Fold {
  const day = Math.floor(tick / TICKS_PER_DAY);
  for (let k = log.length - 1; k >= 0; k -= 1) {
    const e = log[k]!;
    if (Math.floor(e.tick / TICKS_PER_DAY) < day) break;
    if (LAWLESS.has(e.type)) return 'more';
  }
  return 'first';
}
