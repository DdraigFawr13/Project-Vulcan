// Keep it fresh (P8 Slice 1, V-375): a water Gifted at a store (the home store or a store of a
// kind) where food lies spoiling marks it fresh till the next dawn (state `fresh:<store>`, the
// tick it ends); that midnight its food loses gift.json `cast.daily.fresh` per cent of its loss
// (spoil.ts `freshShare`). The cast's need is the store's food and what it lost last week.
import { TICKS_PER_DAY, TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { depotAt, depotsOf, itemsOf, storeOf } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { floorsOf, placeOf, rateOf } from './spoil.ts';

const rows = (ctx: SystemContext): EntityRow[] => ctx.world.entities['spoilWeek'] ?? [];

/** The store key of a stack: a store of a kind's id, 0 the home store, -1 elsewhere. */
function storeKey(ctx: SystemContext, i: EntityRow, floors: ReadonlySet<number>): number {
  const place = placeOf(ctx.world, i, floors);
  if (place === 'store') return 0;
  if (place !== 'walled' && place !== 'below') return -1;
  return depotAt(ctx.world, i['x'] as number, i['y'] as number, i['z'] as number)?.id ?? -1;
}

/** Whether a store's food keeps fresh tonight. */
export const isFresh = (ctx: SystemContext, store: number): boolean =>
  (ctx.world.systems['keep']?.[`fresh:${store}`] ?? 0) > ctx.world.tick;

/** A store near `p` with food spoiling there and not kept fresh yet: its key, its name, what it
 * lost at the last week it lost any, and the line to cite. */
export function freshStoreNear(
  ctx: SystemContext,
  p: EntityRow,
  near: number,
): { store: number; where: string; lost: number; cite: number } | undefined {
  const store = nearestStore(ctx, p, near);
  return store === undefined ? undefined : described(ctx, store);
}

/** The key of the nearest store within `near` of `p` with food spoiling and not kept fresh. */
function nearestStore(ctx: SystemContext, p: EntityRow, near: number): number | undefined {
  const { world, content } = ctx;
  const [x, y, z] = [p['x'] as number, p['y'] as number, p['z'] as number];
  const floors = floorsOf(world, content);
  let best: { store: number; d: number } | undefined;
  for (const i of itemsOf(world)) {
    if (i['holder'] || i['z'] !== z) continue;
    const d = Math.max(Math.abs((i['x'] as number) - x), Math.abs((i['y'] as number) - y));
    if (d > near || (best && d >= best.d)) continue;
    const store = storeKey(ctx, i, floors);
    if (store < 0 || isFresh(ctx, store) || !rateOf(world, content, i, floors)) continue;
    best = { store, d };
  }
  return best?.store;
}

/** A store's name, what it lost at the last week it lost any, and the line to cite. */
function described(ctx: SystemContext, store: number) {
  const { world, content } = ctx;
  const mine = rows(ctx).filter((r) => r['store'] === store);
  const week = Math.max(-1, ...mine.map((r) => r['week'] as number));
  const last = mine.filter((r) => r['week'] === week);
  const depot = depotsOf(world).find((d) => d.id === store);
  const kind = content.buildings.stores.kinds.find((k) => k.id === depot?.['store']);
  const built = depot
    ? (depot['built'] as number) || (depot['line'] as number)
    : ((storeOf(world)[0]?.['made'] as number | undefined) ?? 0);
  return {
    store,
    where: `the ${kind ? kind.name.toLowerCase() : content.work.keep.words.home}`,
    lost: last.reduce((n, r) => n + (r['count'] as number), 0),
    cite: (last[0]?.['line'] as number | undefined) || built,
  };
}

/** Marks a store's food fresh till the next dawn (life.json `sleep.to`). */
export function keepFresh(ctx: SystemContext, store: number): void {
  const day = Math.floor(ctx.world.tick / TICKS_PER_DAY) * TICKS_PER_DAY;
  const dawn = day + ctx.content.life.sleep.to * TICKS_PER_HOUR;
  (ctx.world.systems['keep'] ??= {})[`fresh:${store}`] =
    dawn > ctx.world.tick ? dawn : dawn + TICKS_PER_DAY;
}
