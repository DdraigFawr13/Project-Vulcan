// Whether a building would shut ground off from the green (moved from site.ts, 6F Slice 3, to
// keep site.ts under its size limit).
import type { EngineContent, WorldState } from '../core/index.ts';
import { withBuiltAll } from '../map/index.ts';
import { reachFrom, type Spot } from '../paths/index.ts';
import { inRect, onEdge, type Rect } from './way.ts';

/** Whether a building's edge would cut the green off from ground beside it that it reaches now: a
 * narrow gap between the edge and another fence or a boulder (ledger: a wood yard sealed the
 * pasture's only gate, and the flock was never folded again; a house built across the granary's
 * way in walled its door into a pocket, 5B Bundle 3). */
export function shutsOff(
  world: WorldState,
  content: EngineContent,
  rect: Rect,
  door: Spot,
  green: Spot,
): boolean {
  const map = world.map;
  const ring = { x: rect.x - 1, y: rect.y - 1, w: rect.w + 2, h: rect.h + 2 };
  const edge: number[] = [];
  const beside: Spot[] = [];
  for (let y = ring.y; y < ring.y + ring.h; y += 1)
    for (let x = ring.x; x < ring.x + ring.w; x += 1) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      if (inRect(rect, x, y)) {
        if (onEdge(rect, x, y) && !(x === door.x && y === door.y)) edge.push(y * map.width + x);
      } else beside.push({ x, y, z: 0 });
    }
  const now = reachFrom(content, map, green);
  const reached = beside.filter(now);
  if (!reached.length) return false;
  const wall = content.buildings.parts.findIndex((p) => p.kind === 'wall') + 1;
  return withBuiltAll(map, edge, wall, () => {
    const after = reachFrom(content, map, green);
    return reached.some((s) => !after(s));
  });
}
