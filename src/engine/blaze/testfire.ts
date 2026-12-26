// Test mode only (V-041: a direct order, refused outside test mode): the first thatched house set
// alight at once for the screens' check (P8 Slice 6), since a real fire waits a year or more.
// Nothing happens while no thatch stands.
import { greenOf, gapOf } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { begin, thatchNow } from './begin.ts';

export function showFire(ctx: SystemContext, line: number): void {
  const green = { ...greenOf(ctx.world), w: 1, h: 1 };
  const thing = thatchNow(ctx).sort(
    (a, b) => gapOf(a, green) - gapOf(b, green) || a.ref - b.ref,
  )[0];
  if (thing) begin(ctx, { kind: 'hearth', thing, by: 0, causes: [line] });
}
