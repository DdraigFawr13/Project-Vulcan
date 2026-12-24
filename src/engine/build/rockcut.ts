// Rooms cut into the rock (6F Slice 6, V-295 q3, q4): a store or a home is cut sideways into a
// deep rock face (map `deepFace`), walked into by its mouth, with the rock left standing round it
// as its walls and roof. Each is a `cut` row: its footprint, the mouth (the tile in the face's
// edge, dug first), what it is for (`store`: a larder's cellar, keep `cellar.ts`; `home`: a house
// row, rockhome.ts) and the row it is for. Miners dig it like a tunnel (land `cellar.ts`), one
// cut at a time; the last tile dug finishes it. Nothing here reads mine or keep: shafts are read
// as data.
import {
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { addEntity, entityOf } from '../entity/index.ts';
import { deepFace, eachKnown, seamAt } from '../map/index.ts';
import { canReach, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { planAt } from './plans.ts';
import { housesOf, inRect, onEdge, rectOf, type Rect } from './site.ts';

export const cutsOf = (world: WorldState): EntityRow[] => world.entities['cut'] ?? [];

/** The cut being dug, if any (one at a time). */
export const cutting = (world: WorldState): EntityRow | undefined =>
  cutsOf(world).find((c) => c['state'] === 'plan');

/** A footprint behind a deep face: the rectangle, its mouth and the open tile before it. */
export interface CutSite extends Rect {
  mouth: Spot;
  front: Spot;
  far: number;
}

const SIDES: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Whether surface tile (x, y) lies in a room cut or being cut into the rock (not sent back):
 * quarriers leave it be (land `gather.ts`). */
export const inCut = (world: WorldState, x: number, y: number): boolean =>
  cutsOf(world).some((c) => c['state'] !== 'sent' && inRect(rectOf(c), x, y));

/** Whether surface tile `i` is taken by a cut, a house, a store, a plan, a shaft's mouth or
 * anything built. */
function taken(world: WorldState, i: number): boolean {
  const map = world.map;
  const [x, y] = [i % map.width, Math.floor(i / map.width)];
  if (map.built[i] || map.features[i] || seamAt(map, i) || planAt(world, x, y)) return true;
  const rows = [
    ...cutsOf(world).filter((c) => c['state'] !== 'sent'),
    ...housesOf(world).filter((h) => h['state'] !== 'sent'),
    ...(world.entities['depot'] ?? []).filter((d) => d['z'] === 0),
  ];
  if (rows.some((r) => inRect(rectOf(r), x, y))) return true;
  return (world.entities['shaft'] ?? []).some((s) => s['x'] === x && s['y'] === y);
}

/** The footprint `wide` across and `deep` into the rock behind face tile `i` on side (dx, dy),
 * or undefined where any tile of it is not bare stone or is taken. */
function behind(
  world: WorldState,
  content: EngineContent,
  i: number,
  [dx, dy]: [number, number],
  wide: number,
  deep: number,
): Rect | undefined {
  const map = world.map;
  const [x, y] = [i % map.width, Math.floor(i / map.width)];
  const half = Math.floor(wide / 2);
  const tiles: [number, number][] = [];
  // Rows go into the rock (away from the open side); across runs along the face.
  for (let k = 0; k < deep; k += 1)
    for (let a = -half; a < wide - half; a += 1)
      tiles.push(dx ? [x - dx * k, y + a] : [x + a, y - dy * k]);
  for (const [tx, ty] of tiles) {
    if (tx < 1 || ty < 1 || tx >= map.width - 1 || ty >= map.height - 1) return undefined;
    const t = ty * map.width + tx;
    if (!content.terrain.kinds[map.tiles[t]!]?.stone || taken(world, t)) return undefined;
  }
  const xs = tiles.map(([tx]) => tx);
  const ys = tiles.map(([, ty]) => ty);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  return { x: x0, y: y0, w: Math.max(...xs) - x0 + 1, h: Math.max(...ys) - y0 + 1 };
}

/** The nearest footprint to `from` (within `reach` tiles, Chebyshev) cut `wide` across and `deep`
 * into a deep face whose open side can be walked to from `from`, and that `fits` (the town ring
 * for a home); ties in tile order. */
export function faceRoom(
  world: WorldState,
  content: EngineContent,
  from: Spot,
  reach: number,
  [wide = 3, deep = 3]: readonly number[],
  fits: (r: Rect) => boolean = () => true,
): CutSite | undefined {
  const map = world.map;
  const minDeep = content.work.mine.deep;
  let best: CutSite | undefined;
  eachKnown(map, [[from.x, from.y, reach]], (i, x, y) => {
    const far = Math.max(Math.abs(x - from.x), Math.abs(y - from.y));
    if (far > reach || (best && far >= best.far)) return;
    if (!deepFace(content, map, i, minDeep) || taken(world, i)) return;
    for (const side of SIDES) {
      const front = { x: x + side[0], y: y + side[1], z: 0 };
      const k = content.terrain.kinds[map.tiles[front.y * map.width + front.x]!];
      if (!k || k.stone || k.solid || k.water) continue;
      const r = behind(world, content, i, side, wide, deep);
      if (!r || !fits(r) || !canReach(content, map, from, front)) continue;
      best = { ...r, mouth: { x, y, z: 0 }, front, far };
      return;
    }
  });
  return best;
}

/** A cut row for `site`, for `kind` (`store` or `home`) and row `of`, under `line`. */
export function planCut(
  world: WorldState,
  site: CutSite,
  kind: 'store' | 'home',
  of: number,
  line: number,
): number {
  const mouth = site.mouth.y * world.map.width + site.mouth.x;
  return addEntity(world, 'cut', {
    ...{ x: site.x, y: site.y, w: site.w, h: site.h, mouth, for: kind, of, line },
    ...{ state: 'plan', dug: 0, last: world.tick },
  });
}

/** Hourly: a room being cut that nobody has cut into for `roofs.rock.stall` days is left
 * (`build.cutLeft`, citing its plan), and a home with it is sent back, so homes are sited again;
 * a home sent back from the Build sheet is cut no further. */
export function leaveStalledCuts(ctx: SystemContext): void {
  const { world, content } = ctx;
  const c = cutting(world);
  if (!c) return;
  const h = c['for'] === 'home' ? entityOf(world, 'house', c['of'] as number) : undefined;
  if (h?.['state'] === 'sent') {
    c['state'] = 'sent';
    return;
  }
  const days = content.buildings.roofs.rock.stall;
  if (world.tick - (c['last'] as number) < days * TICKS_PER_DAY) return;
  ctx.emit('build.cutLeft', {
    causes: [c['line'] as number],
    data: { what: c['for'] === 'home' ? 'a home' : 'a store', days },
  });
  c['state'] = 'sent';
  if (h?.['state'] === 'plan') h['state'] = 'sent';
}

/** The tiles of a cut still to dig: its mouth, then its inside, those still stone, as surface
 * tile indices. */
export function cutToDig(world: WorldState, content: EngineContent, c: EntityRow): number[] {
  const map = world.map;
  const r = rectOf(c);
  const out = [c['mouth'] as number];
  for (let y = r.y; y < r.y + r.h; y += 1)
    for (let x = r.x; x < r.x + r.w; x += 1) if (!onEdge(r, x, y)) out.push(y * map.width + x);
  return out.filter((i) => !!content.terrain.kinds[map.tiles[i]!]?.stone);
}

/** The cut is dug out (`line` the last tile's): `dug` set, and true; false while tiles remain. */
export function cutDone(ctx: SystemContext, c: EntityRow, line: number): boolean {
  if (c['state'] !== 'plan' || cutToDig(ctx.world, ctx.content, c).length) return false;
  Object.assign(c, { state: 'dug', dug: line });
  return true;
}
