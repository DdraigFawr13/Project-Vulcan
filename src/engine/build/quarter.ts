// The smelly quarter (6D Slice 2, GROWING_TOWN "Work by its ground"): the midden, the tan pits,
// the kiln and the butcher's yard keep from homes. A site's `homesNear` is how many houses have
// their middle within `town.quarter.near` tiles of it; siting adds `town.quarter.weigh` tiles a
// house to how far out it reckons a site, so the smoke and the smell go to the side of town where
// fewest live. Works already built never move.
import type { EngineContent, WorldState } from '../core/index.ts';
import { housesOf, rectOf } from './site.ts';

/** A counter of houses near a tile, its cost in tiles of distance (`weigh` a house). */
export function quarterOf(
  world: WorldState,
  content: EngineContent,
): (x: number, y: number) => number {
  const { near, weigh } = content.town.quarter;
  const mids = housesOf(world).map((h) => {
    const r = rectOf(h);
    return [r.x + (r.w >> 1), r.y + (r.h >> 1)] as const;
  });
  return (x, y) =>
    weigh * mids.filter(([mx, my]) => Math.max(Math.abs(mx - x), Math.abs(my - y)) <= near).length;
}
