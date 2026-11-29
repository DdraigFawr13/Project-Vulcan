// The market system (6D Slice 6, V-257): trade before coin. Hourly it brings the pedlar's carts on
// their days (cart.ts) until the lord grants a market, then a market day each month (days.ts).
// Owns the `cart` table; state `carts` (carts come, for their turns), `day` (the last market day),
// `traveller` and `from` (a traveller who asks to stay, read by the strangers).
import { marketOf } from '../lord/index.ts';
import type { System } from '../sim/index.ts';
import { CART_TABLES, cartComes, cartDue, nextSource } from './cart.ts';
import { holdMarketDay, marketDayDue } from './days.ts';

export const marketSystem: System = {
  id: 'market',
  every: 'hour',
  stream: 'market',
  emits: ['market.cart', 'market.cartWent', 'market.day'],
  initialState: { carts: 0, day: -1, traveller: 0, from: 0 },
  tables: CART_TABLES,
  run(ctx) {
    if (marketDayDue(ctx)) holdMarketDay(ctx);
    else if (!marketOf(ctx.world) && cartDue(ctx) >= 0)
      cartComes(ctx, nextSource(ctx, ctx.content.town.market.pedlar.reach));
  },
};
