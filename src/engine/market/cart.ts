// The carts (6D Slice 6 part 1, V-257): on each `pedlar.come` day, at `pedlar.hour`, a cart comes
// up the road from one of the valley's neighbours within `pedlar.reach` days, taking turns, the
// nearest first, with the wares of its kind of place (`market.wares`). A valley with no neighbour
// that near gets one cart a year, on the first such day, "from down the road" with the mixed wares.
// It swaps on the green what lies above the stock levels for what the valley is short of (swap.ts),
// laying its wares on the green for the haulers, and waits there `pedlar.waits` hours.
import { list, TICKS_PER_DAY, TICKS_PER_HOUR } from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import { roadHeld } from '../band/index.ts';
import { greenOf } from '../build/index.ts';
import { layItem } from '../goods/index.ts';
import { carryWord, leanTally } from '../lean/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import {
  buyerSpares,
  buyerWants,
  nameOf,
  sideWords,
  sparesOf,
  strike,
  takeSide,
  wantsOf,
  type Side,
} from './swap.ts';

export const CART_TABLES: Schemas = {
  /** A cart that came: where from, its line (the swap, or going on), and the tick it leaves the
   * green. The last `CARTS_KEPT` are kept. */
  cart: { place: 'text', kind: 'text', line: 'event', until: 'int' },
};

const CARTS_KEPT = 8;

/** The world and its content: all a look ahead reads. */
type Ground = Pick<SystemContext, 'world' | 'content'>;

/** Whether raiders camp on the road a cart from `place` would take (P8 Slice 5, V-381). */
export const cartHeld = (ctx: Ground, place: string): boolean =>
  neighboursOf(ctx.world.seed, ctx.content).some(
    (n) => n.name === place && roadHeld(ctx.world, n.dir),
  );

/** The neighbours within `reach` days, nearest first. */
export const nearOf = (ctx: Ground, reach: number) =>
  neighboursOf(ctx.world.seed, ctx.content)
    .filter((n) => n.days <= reach)
    .sort((a, b) => a.days - b.days || (a.name < b.name ? -1 : 1));

/** Where a cart comes from, and what it carries. */
export interface Source {
  place: string;
  kind: string;
  from: string;
  items: readonly string[];
}

/** The source of cart number `turn`: the neighbours within `reach` in turn, else down the road. */
function sourceAt(ctx: Ground, reach: number, turn: number): Source {
  const p = ctx.content.town.market.pedlar;
  const near = nearOf(ctx, reach);
  const n = near[turn % Math.max(1, near.length)];
  const wares = ctx.content.town.market.wares;
  const ware = wares.find((w) => n && w.kinds.includes(n.kind)) ?? wares.at(-1)!;
  if (!n) return { place: '', kind: '', from: p.road, items: ware.items };
  const from = p.from
    .replace('{place}', n.name)
    .replace('{what}', ware.words)
    .replace('{days}', String(n.days))
    .replace('{dir}', n.dir);
  return { place: n.name, kind: n.kind, from, items: ware.items };
}

/** The next cart's source: the neighbours within `reach` in turn (state `carts`), else down the
 * road. */
export function nextSource(ctx: SystemContext, reach: number): Source {
  const turn = ctx.state['carts'] ?? 0;
  ctx.state['carts'] = turn + 1;
  return sourceAt(ctx, reach, turn);
}

/** The market page (6D Slice 8): the next pedlar's cart, its `come` entry and where from; none
 * while the market right holds (market days bring the carts then). */
export function nextCart(ctx: Ground): {
  come: { month: string; day: number; after: string };
  from: Source;
} {
  const { world, content } = ctx;
  const p = content.town.market.pedlar;
  const { daysPerMonth, monthsPerYear, monthNames } = content.calendar;
  const year = daysPerMonth * monthsPerYear;
  // At the due tick itself the cart has just come, so today's entry counts as a year away.
  const now = ((world.tick + 1) / TICKS_PER_DAY - p.hour / 24) % year;
  const lone = nearOf(ctx, p.reach).length === 0;
  const due = p.come
    .map((c, i) => ({ c, i, d: monthNames.indexOf(c.month) * daysPerMonth + c.day - 1 }))
    .filter((x) => !lone || x.i === 0)
    .sort((a, b) => ((a.d - now + year) % year) - ((b.d - now + year) % year))[0]!;
  const turn = world.systems['market']?.['carts'] ?? 0;
  return { come: due.c, from: sourceAt(ctx, p.reach, turn) };
}

/** Whether a cart is due this hour: which `come` entry it is, or -1. */
export function cartDue(ctx: SystemContext): number {
  const { world, content } = ctx;
  const p = content.town.market.pedlar;
  if (Math.floor((world.tick % TICKS_PER_DAY) / TICKS_PER_HOUR) !== p.hour) return -1;
  if (world.tick % TICKS_PER_HOUR) return -1;
  const { daysPerMonth, monthsPerYear, monthNames } = content.calendar;
  const doy = Math.floor(world.tick / TICKS_PER_DAY) % (daysPerMonth * monthsPerYear);
  const at = p.come.findIndex(
    (c) => monthNames.indexOf(c.month) * daysPerMonth + c.day - 1 === doy,
  );
  if (at > 0 && !hasNeighbours(ctx)) return -1;
  return at;
}

const hasNeighbours = (ctx: SystemContext): boolean =>
  nearOf(ctx, ctx.content.town.market.pedlar.reach).length > 0;

/** A cart from `src` comes and swaps, or goes on with a line saying why; its line. A buyer
 * (6U Slice 3) takes only the goods it `buys` and leaves its wares whether the valley is short of
 * them or not. Either way the cart carries the word of a lean down the road (lean `carryWord`). */
export function cartComes(
  ctx: SystemContext,
  src: Source,
  cause = 0,
  buyer?: { buys: readonly string[]; keep?: number },
): number {
  const { world, content } = ctx;
  const spares = buyer ? buyerSpares(world, content, buyer) : sparesOf(world, content);
  const wants = buyer ? buyerWants(world, content, src.items) : wantsOf(world, content, src.items);
  const { took, left } = strike(content, spares, wants);
  const line =
    took.length && left.length
      ? swap(ctx, src.from, took, left, cause)
      : went(ctx, src, spares, wants, cause);
  const until = world.tick + content.town.market.pedlar.waits * TICKS_PER_HOUR;
  addEntity(world, 'cart', { place: src.place, kind: src.kind, line, until });
  const rows = world.entities['cart'] ?? [];
  if (rows.length > CARTS_KEPT) rows.splice(0, rows.length - CARTS_KEPT);
  carryWord(ctx, line, 'A cart');
  return line;
}

function swap(ctx: SystemContext, from: string, took: Side[], left: Side[], cause: number) {
  const { world, content } = ctx;
  for (const s of took) {
    takeSide(world, content, s);
    leanTally(world, `sold:${s.good}`, s.n);
  }
  const line = ctx.emit('market.cart', {
    causes: [cause, ...took.flatMap((s) => (s.line ? [s.line] : []))].filter((c) => c > 0),
    data: {
      ...{ from, took: sideWords(content, took), left: sideWords(content, left) },
      held: took.map((s) => s.held).join('; '),
    },
  });
  const at = greenOf(world);
  for (const s of left) layItem(world, { kind: s.good, count: s.n, ...at, made: line });
  return line;
}

function went(ctx: SystemContext, src: Source, spares: Side[], wants: Side[], cause: number) {
  const { content } = ctx;
  const p = content.town.market.pedlar;
  return ctx.emit('market.cartWent', {
    causes: cause ? [cause] : [],
    data: {
      from: src.from,
      wares: list(src.items.map((k) => nameOf(content, k))),
      why: !spares.length ? p.none : !wants.length ? p.short : p.little,
    },
  });
}
