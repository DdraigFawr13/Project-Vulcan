// Buyer carts (6U Slice 3, V-276 q6): on each of `leans.buyer.come`'s days, at `pedlar.hour`, for
// each lean the valley is known for (lean `buyersOf`, its known line the cause), a buyer comes from
// the nearest neighbour whose wares do not carry that good, else from down the road, and takes only
// the lean's goods above their stock levels (swap.ts `buyerSpares`), leaving its wares.
import { clockAt, TICKS_PER_HOUR } from '../core/index.ts';
import { buyersOf } from '../lean/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { cartComes, cartHeld, nearOf, type Source } from './cart.ts';

/** Whether a buyers' day starts this hour. */
export function buyersDue(ctx: SystemContext): boolean {
  const { world, content } = ctx;
  if (world.tick % TICKS_PER_HOUR) return false;
  const c = clockAt(world.tick, content.calendar);
  if (c.hour !== content.town.market.pedlar.hour) return false;
  const month = content.calendar.monthNames[c.month];
  return content.leans.buyer.come.some((d) => d.month === month && d.day === c.day);
}

/** The buyer for `buys`: the nearest neighbour whose wares carry none of them. */
function buyerFrom(ctx: SystemContext, word: string, buys: readonly string[]): Source {
  const { content } = ctx;
  const b = content.leans.buyer;
  const wares = content.town.market.wares;
  const waresOf = (kind: string) =>
    (wares.find((w) => w.kinds.includes(kind)) ?? wares.at(-1)!).items;
  const n = nearOf(ctx, Infinity).find((h) => !waresOf(h.kind).some((k) => buys.includes(k)));
  if (!n)
    return {
      place: '',
      kind: '',
      from: b.road.replace('{word}', word),
      items: wares.at(-1)!.items,
    };
  const from = b.from
    .replace('{place}', n.name)
    .replace('{word}', word)
    .replace('{days}', String(n.days))
    .replace('{dir}', n.dir);
  return { place: n.name, kind: n.kind, from, items: waresOf(n.kind) };
}

/** The day's buyers, one for each lean known. */
export function buyersCome(ctx: SystemContext): void {
  for (const { def, word, line } of buyersOf(ctx.world, ctx.content)) {
    const src = buyerFrom(ctx, word, def.buys);
    if (!cartHeld(ctx, src.place)) cartComes(ctx, src, line, def);
  }
}
