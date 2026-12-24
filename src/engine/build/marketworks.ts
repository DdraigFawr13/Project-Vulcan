// What market days bring (6D Slice 6 part 2, V-257): while the valley holds the lord's market
// right (the lord row's `market`, read as data), each work is wanted once the one before it stands
// and a market day has been held since (the market's state `dayLine`, read as data), its line
// citing that day: the green paved as a square (`works.square.r` tiles round it, a `road` row of
// kind `square`), `works.stalls.n` stalls on it, the market cross by the green, then a cart yard
// beside the square once a market day brings `works.yard.carts` carts. The square and the yard wait
// for stone like any road, ranked by the Build sheet's Market row (lanes.ts `planRank`); stalls and
// the cross are works (strains.ts `planWork`). The stocks stand by the cross once it is built
// (people defy.ts reads `crossOf`).
import { ofKind } from '../entity/index.ts';
import { TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { itemsAt, raiseStock } from '../goods/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { furnitureOf, piecesOf } from './furniture.ts';
import { layOut } from './lanes.ts';
import { layable, roadsOf } from './roads.ts';
import { openNear, planWork } from './strains.ts';

export const STALL = 'stall';
export const CROSS = 'market-cross';
export const SQUARE = 'square';
export const CART_YARD = 'yard';

/** The built market cross, if any (the stocks stand by it). */
export const crossOf = (world: WorldState): EntityRow | undefined => piecesOf(world, CROSS)[0];

const roadOf = (world: WorldState, kind: string) =>
  roadsOf(world).find((r) => r['kind'] === kind && r['state'] !== 'next');

/** The free tiles within `r` of the green, nearest first, at most `most`, beyond `from`. */
function tilesRound(ctx: SystemContext, green: Spot, r: number, from = -1, most = Infinity) {
  const ok = layable(ctx);
  const w = ctx.world.map.width;
  const out: number[] = [];
  for (let d = Math.max(0, from + 1); d <= r && out.length < most; d += 1)
    for (let dy = -d; dy <= d; dy += 1)
      for (let dx = -d; dx <= d; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== d || out.length >= most) continue;
        const [x, y] = [green.x + dx, green.y + dy];
        if (x >= 0 && y >= 0 && x < w && ok(y * w + x)) out.push(y * w + x);
      }
  return out;
}

/** The want's words: `why` with the day's carts filled in. */
const words = (why: string, carts: number) =>
  why
    .replace('{n}', carts === 1 ? 'One cart' : String(carts))
    .replace(/^./, (c) => c.toUpperCase());

/** A stall's spot: the square's paved tile nearest the green, not the green's own, with no piece
 * or goods on it (6D review q1: open ground refuses paving, so stalls fell outside the square). */
function onSquare(world: WorldState, green: Spot, taken: Set<string>): Spot | undefined {
  const w = world.map.width;
  const tiles = (roadOf(world, SQUARE)?.['tiles'] as number[] | undefined) ?? [];
  const at = tiles
    .map((i) => ({ x: i % w, y: Math.floor(i / w), z: 0 }))
    .find(
      (s) =>
        (s.x !== green.x || s.y !== green.y) &&
        !taken.has(`${s.x},${s.y}`) &&
        !itemsAt(world, s.x, s.y, 0).length,
    );
  return at;
}

/** Plans one work piece of `kind` near the green for the market day `day`: a stall on the
 * square, the cross on open ground by it. */
function planPiece(
  ctx: SystemContext,
  kind: string,
  green: Spot,
  why: string,
  day: number,
): boolean {
  const { content } = ctx;
  const taken = new Set(furnitureOf(ctx.world).map((f) => `${f['x']},${f['y']}`));
  const r = content.town.market.works.square.r;
  const stall = kind === STALL ? onSquare(ctx.world, green, taken) : undefined;
  const at = stall ?? openNear(ctx, green, r + 1, green, (x, y) => !taken.has(`${x},${y}`));
  if (!at) return false;
  const strain = content.town.market.works.strain;
  const where = kind === CROSS ? 'by the green' : stall ? 'on the square' : 'by the square';
  const line = planWork(ctx, kind, at, { where, why, strain }, [day]);
  const def = content.buildings.furniture.kinds.find((k) => k.id === kind)!;
  raiseStock(ctx, def.material ?? content.buildings.furniture.material, def.name, line);
  return true;
}

/** Paves `tiles` as a road row of `kind`, its line citing the market day. */
function pave(ctx: SystemContext, kind: string, tiles: number[], why: string, day: number) {
  if (!tiles.length) return false;
  const type = kind === SQUARE ? 'town.squarePlanned' : 'town.cartYardPlanned';
  const strain = ctx.content.town.market.works.strain;
  const line = ctx.emit(type, { causes: [day], data: { tiles: tiles.length, strain, why } });
  layOut(ctx, { from: 'the green', to: 'the green', kind }, tiles, line);
  return true;
}

/** The next market work in order, once the one before it stands, as a call that says whether it
 * planned anything; undefined while none is due. */
function nextWork(
  ctx: SystemContext,
  green: Spot,
  carts: number,
  day: number,
): (() => boolean) | undefined {
  const { world, content } = ctx;
  const w = content.town.market.works;
  const square = roadOf(world, SQUARE);
  const pieces = (kind: string) => ofKind(world, 'furniture', kind);
  const built = (kind: string) => pieces(kind).every((f) => f['state'] === 'built');
  if (!square)
    return () =>
      pave(ctx, SQUARE, tilesRound(ctx, green, w.square.r), words(w.square.why, carts), day);
  if (square['state'] !== 'built') return undefined;
  if (pieces(STALL).length < w.stalls.n)
    return () => planPiece(ctx, STALL, green, words(w.stalls.why, carts), day);
  if (!built(STALL)) return undefined;
  if (!pieces(CROSS).length)
    return () => planPiece(ctx, CROSS, green, words(w.cross.why, carts), day);
  if (!built(CROSS) || roadOf(world, CART_YARD) || carts < w.yard.carts) return undefined;
  const tiles = tilesRound(ctx, green, w.square.r + 3, w.square.r, w.yard.tiles);
  return () => pave(ctx, CART_YARD, tiles, words(w.yard.why, carts), day);
}

/** Hourly, once a day: the next market work, after a market day since the last was planned. A day
 * held while the work before still stands unbuilt is kept for when it is built. Read on the first
 * hour of the day after, as the market day comes at `pedlar.hour`. */
export function planMarketWorks(ctx: SystemContext, green: Spot): void {
  const { world, state } = ctx;
  const today = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['marketDay'] === today + 1) return;
  state['marketDay'] = today + 1;
  const m = world.systems['market'];
  const day = m?.['dayLine'] ?? 0;
  if (!world.entities['lord']?.[0]?.['market'] || day <= (state['marketSeen'] ?? 0)) return;
  const plan = nextWork(ctx, green, m?.['dayCarts'] ?? 0, day);
  // A work that found no ground keeps the day, to try again tomorrow (6D review).
  if (plan?.()) state['marketSeen'] = day;
}
