// The market right (6D Slice 6 part 2, V-257): a `market` step on the favour ladder, reached at a
// visit once the town is a village (`town.market.right.stage`, read from the town system's state
// as data). Unlike the charter and the forest it is not kept: a later visit with favour under the
// line takes it back, with a line, and market days stop (market MODULE.md).
import type { WorldState } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { lordName, lordRow } from './tables.ts';

/** The line the market right was granted on, or 0 while the valley holds none. */
export const marketOf = (world: WorldState): number =>
  (world.entities['lord']?.[0]?.['market'] as number | undefined) ?? 0;

/** Whether the town is big enough for a market (its stage at `right.stage` or past it). */
export function marketDue(ctx: SystemContext): boolean {
  const stages = ctx.content.town.stages;
  const at = stages.findIndex((s) => s.id === ctx.content.town.market.right.stage);
  return (ctx.world.systems['town']?.['stage'] ?? 0) >= at;
}

/** The right granted at step line `line`. */
export function grantMarket(ctx: SystemContext, line: number): void {
  lordRow(ctx.world)!['market'] = line;
}

/** Favour fell under the line at the visit of `cause`: the right is taken back. */
export function takeMarket(ctx: SystemContext, cause: number, favour: number): void {
  const lord = lordRow(ctx.world)!;
  const granted = marketOf(ctx.world);
  if (!granted) return;
  ctx.emit('lord.marketTaken', {
    causes: [cause, granted],
    data: { lord: lordName(lord), reeve: lord['reeve'] as string, favour },
  });
  lord['market'] = 0;
}
