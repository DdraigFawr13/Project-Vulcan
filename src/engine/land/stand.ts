// The best known stand (6U balance, 2026-12-13): once the land within `scout.far` is all seen, a
// trip for wood, stone or food has no unseen edge to make for, and a colony that had felled every
// tree in reach sat with logs 0 beside woods it knew of (Crow 1, years 2 and 3). The trip then
// makes for the nearest known spot past the work areas with at least `known.least` of the need
// within `known.place` tiles, the most on a tie; once home the scout tells of it as of any find.
import type { WorldState } from '../core/index.ts';
import { eachKnown, inAreas, workAreas } from '../map/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { BEYOND, origin } from './places.ts';
import { sourceAt, type Good } from './sources.ts';

/** Grid step of the look, in tiles: a stand is `place` across, so it cannot slip between. */
const STEP = 6;

/** Kept for the day: everyone free asks it in the same minutes. */
const KEPT = new WeakMap<
  WorldState,
  Map<string, { day: number; at: [number, number] | undefined }>
>();

/** A spot to stand at (`stand`) by the nearest known stand of `def`, if any; none for a trip
 * to see what lies beyond. */
export function knownStand(
  ctx: SystemContext,
  def: Good,
  stand: (x: number, y: number) => Spot | undefined,
): Spot | undefined {
  if (def.good === BEYOND) return undefined;
  const at = centreOf(ctx, def);
  return at && stand(...at);
}

/** The centre of the nearest known stand of `def` past the work areas within `far`, if any. */
function centreOf(ctx: SystemContext, def: Good): [number, number] | undefined {
  const { world, content } = ctx;
  const day = Math.floor(world.tick / 1440);
  const kept =
    KEPT.get(world) ?? new Map<string, { day: number; at: [number, number] | undefined }>();
  KEPT.set(world, kept);
  const hit = kept.get(def.good);
  if (hit?.day === day) return hit.at;
  const { far, reach } = content.work.scout;
  const { place, least } = content.terrain.generator.known;
  const [ox, oy] = origin(ctx);
  const areas = workAreas(content, world.map, ox, oy, reach);
  let best: [number, number, number, number] | undefined; // x, y, count, distance
  for (let y = oy - far; y <= oy + far; y += STEP)
    for (let x = ox - far; x <= ox + far; x += STEP) {
      if (x < 0 || y < 0 || x >= world.map.width || y >= world.map.height) continue;
      let n = 0;
      eachKnown(world.map, [[x, y, place]], (i, tx, ty) => {
        if (!inAreas(areas, tx, ty) && sourceAt(ctx, def, i)) n += 1;
      });
      const d = Math.max(Math.abs(x - ox), Math.abs(y - oy));
      if (n >= least && (!best || d < best[3] || (d === best[3] && n > best[2])))
        best = [x, y, n, d];
    }
  const at: [number, number] | undefined = best && [best[0], best[1]];
  kept.set(def.good, { day, at });
  return at;
}
