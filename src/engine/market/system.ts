// The market system (6D Slice 6, V-257): trade before coin. Hourly it brings the carts on their days
// (cart.ts). Owns the `cart` table and the count of carts come (state `carts`, for their turns).
import type { System } from '../sim/index.ts';
import { CART_TABLES, cartComes, cartDue } from './cart.ts';

export const marketSystem: System = {
  id: 'market',
  every: 'hour',
  emits: ['market.cart', 'market.cartWent'],
  initialState: { carts: 0 },
  tables: CART_TABLES,
  run(ctx) {
    if (cartDue(ctx) >= 0) cartComes(ctx);
  },
};
