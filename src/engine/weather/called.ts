// The weather-caller's calls answered (P7 Slice 7 part 3, V-354 q4), read from engine rite's
// `skycall` table through entity `skyCallsOn` at midnight: a call of rain makes the day wet, and
// the drought's end cites it (state `called`); a shower takes its `by` days off the dry run, so a
// drought eases without ending; after the ice is worked out, a warm wind or a breath lifts the
// day's temperature `by` degrees, so river ice never thaws faster for it.
import { TICKS_PER_DAY } from '../core/index.ts';
import { skyCallsOn } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';

const callsToday = (ctx: SystemContext, kinds: readonly string[]) =>
  skyCallsOn(ctx.world, Math.floor(ctx.world.tick / TICKS_PER_DAY)).filter((c) =>
    kinds.includes(c['kind'] as string),
  );

/** After the day is drawn: a called rain makes it wet. */
export function rainCalled(ctx: SystemContext): void {
  const rain = callsToday(ctx, ['rain'])[0];
  ctx.state['called'] = rain ? (rain['line'] as number) : 0;
  if (rain) ctx.state['wet'] = 1;
}

/** A dry day of a drought: a called shower takes its days off the dry run. */
export function showerCalled(ctx: SystemContext): void {
  for (const c of callsToday(ctx, ['shower']))
    ctx.state['dryRun'] = Math.max(0, ctx.state['dryRun']! - (c['by'] as number));
}

/** After the ice: a warm wind or a breath lifts the day. */
export function windCalled(ctx: SystemContext): void {
  for (const c of callsToday(ctx, ['warm', 'breath']))
    ctx.state['temp'] = ctx.state['temp']! + (c['by'] as number);
}
