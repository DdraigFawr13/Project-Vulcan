// The drain (6D Slice 5 part B, V-255, mock-up q4): once `pits`'s line of cesspits stand, a stone
// drain is wanted down to running water (a stream or river), its mouth on the lowest such water
// within `strains.drain.reach` of the green, so the slops go downstream of the town. Once built
// no home's slops foul the water by it (cesspits.ts `sloppedBy`), but water within
// `strains.drain.below` steps downstream of the mouth (never uphill) is foul instead (care foul.ts
// `belowDrain`), so people learn to drink upstream.
import { ofKind } from '../entity/index.ts';
import { TICKS_PER_DAY, WATER, type EngineContent, type WorldState } from '../core/index.ts';
import { raiseStock } from '../goods/index.ts';
import { isKnown } from '../map/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { piecesOf } from './furniture.ts';
import { feltOf, openNear, planWork, strainDef } from './strains.ts';

export const DRAIN = 'drain';
const CESSPIT = 'cesspit';

/** Stream or river (WATER 1 and 2), the water a drain may run to. */
const running = (world: WorldState, i: number): boolean => {
  const w = world.map.water[i] ?? 0;
  return w === 1 || w === 2;
};

const sides = (w: number, i: number): number[] =>
  [i % w > 0 ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0);

/** The lowest known running water within `reach` of the green, the nearest on a tie. */
function mouthFor(world: WorldState, green: Spot, reach: number): number | undefined {
  const map = world.map;
  let best: { i: number; e: number; d: number } | undefined;
  for (let y = Math.max(0, green.y - reach); y <= Math.min(map.height - 1, green.y + reach); y++)
    for (let x = Math.max(0, green.x - reach); x <= Math.min(map.width - 1, green.x + reach); x++) {
      const i = y * map.width + x;
      if (!running(world, i) || !isKnown(map, i)) continue;
      const e = map.elevation[i]!;
      const d = Math.max(Math.abs(x - green.x), Math.abs(y - green.y));
      if (!best || e < best.e || (e === best.e && d < best.d)) best = { i, e, d };
    }
  return best?.i;
}

const below = new WeakMap<WorldState, { id: number; tiles: Set<number> }>();

/** The water tiles the built drain fouls: from the water beside its mouth, side to side through
 * water no higher than the tile before, at most `below` steps. Empty with no drain built. */
export function drainedWater(world: WorldState, content: EngineContent): Set<number> {
  const drain = piecesOf(world, DRAIN)[0];
  if (!drain) return new Set();
  const hit = below.get(world);
  if (hit?.id === drain.id) return hit.tiles;
  const map = world.map;
  const at = (drain['y'] as number) * map.width + (drain['x'] as number);
  let ring = sides(map.width, at).filter((j) => map.water[j]);
  const tiles = new Set(ring);
  for (let k = 1; k < content.town.strains.drain.below && ring.length; k += 1)
    ring = ring.flatMap((i) =>
      sides(map.width, i).filter((j) => {
        if (tiles.has(j) || !map.water[j] || map.elevation[j]! > map.elevation[i]!) return false;
        tiles.add(j);
        return true;
      }),
    );
  below.set(world, { id: drain.id, tiles });
  return tiles;
}

/** Hourly, once a day: a drain to running water once enough cesspits stand. */
export function planDrain(ctx: SystemContext, green: Spot): void {
  const { world, content, state } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['drainDay'] === day + 1) return;
  state['drainDay'] = day + 1;
  if (ofKind(world, 'furniture', DRAIN).length > 0) return;
  const pits = piecesOf(world, CESSPIT);
  const def = strainDef(content, 'pits');
  if (pits.length < def.line) return;
  const dial = content.town.strains.drain;
  const mouth = mouthFor(world, green, dial.reach);
  if (mouth === undefined) return;
  const w = world.map.width;
  const c = { x: mouth % w, y: Math.floor(mouth / w) };
  // On dry ground beside the water, so the mouth tile itself is never taken.
  const at = openNear(ctx, c, dial.near, green, (x, y) =>
    sides(w, y * w + x).some((j) => j === mouth || running(world, j)),
  );
  if (!at) return;
  const water = WATER[world.map.water[mouth] ?? 0] || 'water';
  const line = planWork(
    ctx,
    DRAIN,
    at,
    {
      where: `down to the ${water}`,
      why: feltOf(content, 'pits', { n: pits.length, water }),
      strain: def.name,
    },
    [pits.map((p) => p['made'] as number).sort((a, b) => b - a)[0] ?? 0],
  );
  const kind = content.buildings.furniture.kinds.find((k) => k.id === DRAIN)!;
  raiseStock(ctx, kind.material ?? content.buildings.furniture.material, kind.name, line);
}
