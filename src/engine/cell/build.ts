// Building the cell (6E Slice 4, V-262 q1 A): one room of wattle with a bed and a hearth, built
// by its owner alone in free time (people `cell.ts` walks them there), `dark.cell.minutes` of it.
// Built, they sleep there from tonight (people `goToBed`): warm as in a bed, never homeless.
import type { EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** A minute's work by `p` on their cell `c`, there; the line once it stands. */
export function buildCell(ctx: SystemContext, c: EntityRow, p: EntityRow): void {
  if (c['built']) return;
  c['work'] = (c['work'] as number) + 1;
  if ((c['work'] as number) < ctx.content.callings.dark.cell.minutes) return;
  c['built'] = ctx.emit('cell.built', {
    causes: [c['line'] as number],
    actors: [p.id],
    data: { name: p['name'] as string, where: c['where'] as string },
  });
}
