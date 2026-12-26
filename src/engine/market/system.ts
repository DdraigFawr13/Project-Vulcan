// The market system (6D Slice 6, V-257): trade before coin. Hourly it brings the pedlar's carts on
// their days (cart.ts) until the lord grants a market, then a market day each month (days.ts).
// Owns the `cart` table; state `carts` (carts come, for their turns), `day`, `dayLine` and
// `dayCarts` (the last market day, its line and its carts, read by build's market works),
// `traveller` and `from` (a traveller who asks to stay, read by the strangers); `shunned` (the
// pedlar's visits since a town path he shuns began, fence.ts).
import { marketOf } from '../lord/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { fence, shuns } from './fence.ts';
import { passShut } from '../weather/index.ts';
import { CART_TABLES, cartComes, cartHeld, cartDue, nextSource } from './cart.ts';
import { holdMarketDay, marketDayDue } from './days.ts';
import { buyersCome, buyersDue } from './buyers.ts';

/** The pedlar's cart on its day: kept away by a town path he shuns, else it comes, and the
 * light-fingered sell it what they took (6E Slice 6 part 2). */
function pedlar(ctx: SystemContext): void {
  const src = nextSource(ctx, ctx.content.town.market.pedlar.reach);
  if (cartHeld(ctx, src.place) || shuns(ctx, src)) return;
  fence(ctx, src, cartComes(ctx, src));
}

export const marketSystem: System = {
  id: 'market',
  every: 'hour',
  stream: 'market',
  emits: [
    ...['market.cart', 'market.cartWent', 'market.day', 'lean.known', 'lean.forgotten'],
    ...['market.cartShunned', 'market.fenced'],
  ],
  initialState: { carts: 0, day: -1, dayLine: 0, dayCarts: 0, traveller: 0, from: 0 },
  tables: CART_TABLES,
  refs: ['dayLine', 'traveller'],
  run(ctx) {
    // The pass snowed shut (6F Slice 2): no cart comes until it opens.
    if (passShut(ctx.world)) return;
    if (marketDayDue(ctx)) holdMarketDay(ctx);
    else if (!marketOf(ctx.world) && cartDue(ctx) >= 0) pedlar(ctx);
    if (buyersDue(ctx)) buyersCome(ctx);
  },
};
