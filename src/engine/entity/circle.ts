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

/** Part 4, the hungry stone's ground: the finished stone circle, else a finished standing stone
 * (works.json kind `stone`) within `circle.near` tiles of a surface aura spot; with the spot's
 * school, if any. */
export function holyStone(
  world: WorldState,
  content: EngineContent,
): { row: EntityRow; school: string } | undefined {
  const done = (world.entities['bigwork'] ?? []).filter((w) => w['state'] === 'done');
  const near = content.works.circle.near;
  const spotBy = (w: EntityRow) =>
    world.map.auraSpots.find((s) => {
      if (s.z !== 0) return false;
      const [x, y] = [w['x'] as number, w['y'] as number];
      const dx = Math.max(x - s.x, 0, s.x - (x + (w['w'] as number) - 1));
      const dy = Math.max(y - s.y, 0, s.y - (y + (w['h'] as number) - 1));
      return Math.max(dx, dy) <= near;
    });
  for (const kind of ['circle', 'stone']) {
    const row = done.find((w) => w['kind'] === kind && spotBy(w));
    if (row) return { row, school: spotBy(row)!.school };
  }
  return undefined;
}

/** A great work's title in lower case ("standing stone"). */
export const stoneName = (content: EngineContent, w: EntityRow): string =>
  (content.works.kinds.find((k) => k.id === w['kind'])?.title ?? 'stone').toLowerCase();
