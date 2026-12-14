// The river's course after the map is made (6F Slice 7, V-304): `setWater` is the only writer of
// `map.water` once the generator is done. A great flood takes a bank or leaves sand, cuts a bend
// off as a pond, and a turned river moves the river away from the homes (weather creep.ts,
// bigwork); each change keeps the river reaching the map's edge or a lake (checks.ts).
import type { MapState } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { strandedWater } from './checks.ts';
import { raiseChunk, setTile } from './tiles.ts';

/** Tile `i` becomes water of body `body` (core `WATER`: 0 dry, else stream, river, lake) and
 * terrain kind `kind`, under `cause`: ice, lying snow and standing flood go with the old ground.
 * The tile cites `cause` even when its terrain kind stays the same (river water stilled to a
 * pond). */
export function setWater(
  ctx: SystemContext,
  i: number,
  body: number,
  kind: number,
  cause: number,
): void {
  const map = ctx.world.map;
  const [x, y] = [i % map.width, Math.floor(i / map.width)];
  map.water[i] = body;
  map.ice[i] = 0;
  map.snowLie[i] = 0;
  map.wet[i] = 0;
  setTile(ctx, x, y, kind, cause);
  map.tileCauses[i] = cause;
  raiseChunk(map, x, y);
}

/** Whether `water`, laid over `map`, still takes every river, stream and spring to the map's edge
 * or a lake as well as `map.water` does now (`base`: its stranded tiles, when already counted). */
export function stillReaches(map: MapState, water: Uint8Array, base = strandedWater(map)): boolean {
  const { width, height } = map;
  return strandedWater({ width, height, water }) <= base;
}
