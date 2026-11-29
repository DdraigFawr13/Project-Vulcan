// The carts (6D Slice 6 part 1, V-257): on each `pedlar.come` day, at `pedlar.hour`, a cart comes
// up the road from one of the valley's neighbours within `pedlar.reach` days, taking turns, the
// nearest first, with the wares of its kind of place (`market.wares`). A valley with no neighbour
// that near gets one cart a year, on the first such day, "from down the road" with the mixed wares.
// It swaps on the green what lies above the stock levels for what the valley is short of (swap.ts),
// laying its wares on the green for the haulers, and waits there `pedlar.waits` hours.
import { list, TICKS_PER_DAY, TICKS_PER_HOUR, type EngineContent } from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import { greenOf } from '../build/index.ts';
import { layItem } from '../goods/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { nameOf, sideWords, sparesOf, strike, takeSide, wantsOf, type Side } from './swap.ts';

export const CART_TABLES: Schemas = {
  /** A cart that came: where from, its line (the swap, or going on), and the tick it leaves the
   * green. The last `CARTS_KEPT` are kept. */
  cart: { place: 'text', kind: 'text', line: 'event', until: 'int' },
};

const CARTS_KEPT = 8;

/** Whose cart comes, and its words: the neighbours within reach in turn, else down the road. */
function sourceOf(ctx: SystemContext, turn: number) {
  const { world, content } = ctx;
  const p = content.town.market.pedlar;
  const near = neighboursOf(world.seed, content)
    .filter((n) => n.days <= p.reach)
    .sort((a, b) => a.days - b.days || (a.name < b.name ? -1 : 1));
  const n = near[turn % Math.max(1, near.length)];
  const wares = content.town.market.wares;
  const ware = wares.find((w) => n && w.kinds.includes(n.kind)) ?? wares.at(-1)!;
  if (!n) return { place: '', kind: '', from: p.road, items: ware.items };
  const from = p.from
    .replace('{place}', n.name)
    .replace('{what}', ware.words)
    .replace('{days}', String(n.days))
    .replace('{dir}', n.dir);
  return { place: n.name, kind: n.kind, from, items: ware.items };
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
  if (at > 0 && !hasNeighbours(ctx.world.seed, content)) return -1;
  return at;
}

const hasNeighbours = (seed: string, content: EngineContent): boolean =>
  neighboursOf(seed, content).some((n) => n.days <= content.town.market.pedlar.reach);

/** A cart comes and swaps, or goes on with a line saying why. */
export function cartComes(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const turn = state['carts'] ?? 0;
  state['carts'] = turn + 1;
  const src = sourceOf(ctx, turn);
  const spares = sparesOf(world, content);
  const wants = wantsOf(world, content, src.items);
  const { took, left } = strike(content, spares, wants);
  const line =
    took.length && left.length ? swap(ctx, src.from, took, left) : went(ctx, src, spares, wants);
  const until = world.tick + content.town.market.pedlar.waits * TICKS_PER_HOUR;
  addEntity(world, 'cart', { place: src.place, kind: src.kind, line, until });
  const rows = world.entities['cart'] ?? [];
  if (rows.length > CARTS_KEPT) rows.splice(0, rows.length - CARTS_KEPT);
}

function swap(ctx: SystemContext, from: string, took: Side[], left: Side[]): number {
  const { world, content } = ctx;
  for (const s of took) takeSide(world, content, s);
  const line = ctx.emit('market.cart', {
    causes: took.flatMap((s) => (s.line ? [s.line] : [])),
    data: {
      ...{ from, took: sideWords(content, took), left: sideWords(content, left) },
      held: took.map((s) => s.held).join('; '),
    },
  });
  const at = greenOf(world);
  for (const s of left) layItem(world, { kind: s.good, count: s.n, ...at, made: line });
  return line;
}

function went(
  ctx: SystemContext,
  src: { from: string; items: readonly string[] },
  spares: Side[],
  wants: Side[],
) {
  const { content } = ctx;
  const p = content.town.market.pedlar;
  return ctx.emit('market.cartWent', {
    data: {
      from: src.from,
      wares: list(src.items.map((k) => nameOf(content, k))),
      why: !spares.length ? p.none : !wants.length ? p.short : p.little,
    },
  });
}
