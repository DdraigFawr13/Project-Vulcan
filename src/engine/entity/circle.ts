// The stone circle (P7 Slice 7, V-354 q2), read as data from engine bigwork's `bigwork` table so
// the gift (power, lessons, a cast's rest) need not import it: the finished circle within
// works.json `circle.near` tiles of a spot on the surface.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';

/** The finished stone circle within `circle.near` tiles of (x, y) on level `z`, if any. */
export function circleNear(
  world: WorldState,
  content: EngineContent,
  at: { x: number; y: number; z: number },
): EntityRow | undefined {
  if (at.z !== 0) return undefined;
  const near = content.works.circle.near;
  return (world.entities['bigwork'] ?? []).find((w) => {
    if (w['kind'] !== 'circle' || w['state'] !== 'done') return false;
    const [x, y] = [w['x'] as number, w['y'] as number];
    const dx = Math.max(x - at.x, 0, at.x - (x + (w['w'] as number) - 1));
    const dy = Math.max(y - at.y, 0, at.y - (y + (w['h'] as number) - 1));
    return Math.max(dx, dy) <= near;
  });
}

/** Whether person row `p` stands within reach of a finished stone circle. */
export const byCircle = (world: WorldState, content: EngineContent, p: EntityRow): boolean =>
  !!circleNear(world, content, {
    x: p['x'] as number,
    y: p['y'] as number,
    z: p['z'] as number,
  });
