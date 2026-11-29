// Folk at the market (6D Slice 6 part 2, V-257): in their free evening, while a cart still stands
// on the green (the market's `cart` rows, read as data), people walk over and look its wares over.
// No work stops for it (spec form q4): only free time after the working day goes to the green.
import type { EntityRow } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { toGreen } from '../band/index.ts';

/** Whether a cart still waits on the green. */
const cartOnGreen = (ctx: SystemContext): boolean =>
  (ctx.world.entities['cart'] ?? []).some((c) => (c['until'] as number) > ctx.world.tick);

/** An evening's free time at the carts on the green; true while `p` is there or on the way. */
export function atMarket(ctx: SystemContext, p: EntityRow, evening: boolean): boolean {
  if (!evening || p['z'] !== 0 || !cartOnGreen(ctx)) return false;
  p['doing'] = 'market';
  const g = greenOf(ctx.world);
  const near = Math.max(Math.abs((p['x'] as number) - g.x), Math.abs((p['y'] as number) - g.y));
  if ((p['path'] as number[]).length === 0 && near > 2) toGreen(ctx, p);
  return true;
}
