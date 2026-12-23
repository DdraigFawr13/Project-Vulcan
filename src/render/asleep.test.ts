// Sleepers on the map: the shown part of the figure lands on the pillow (or the middle of the bare
// tile) at every size a person is drawn, and a head is as big as the bed whatever the race.
import { describe, expect, it } from 'vitest';
import { sleepPose } from './asleep.ts';

/** Where the middle of the shown rows falls on the tile, undoing the container's lift and scale. */
function shownAt(bed: 'v' | 'h' | undefined, scale: number) {
  const lift = { x: -16 * (scale - 1), y: -32 * (scale - 1) };
  const p = sleepPose(bed, scale, lift);
  const up = (16 - p.rows / 2) * p.scale;
  const [x, y] = p.angle === 0 ? [p.x, p.y - up] : [p.x - up, p.y];
  return { x: x * scale + lift.x, y: y * scale + lift.y, size: p.scale * scale, rows: p.rows };
}

describe('sleepPose', () => {
  it.each([1.25, 5 / 3])(
    'puts the head on the pillow or the body on the ground at %s×',
    (scale) => {
      const north = shownAt('v', scale);
      expect(north.x).toBeCloseTo(16);
      expect(north.y).toBeLessThan(10);
      const west = shownAt('h', scale);
      expect(west.y).toBeCloseTo(16);
      expect(west.x).toBeLessThan(10);
      expect([north.size, west.size]).toEqual([expect.closeTo(1), expect.closeTo(1)]);
      const ground = shownAt(undefined, scale);
      expect(ground.x).toBeCloseTo(16);
      expect(ground.size).toBeCloseTo(scale);
      expect(ground.rows).toBeGreaterThan(north.rows * 2);
    },
  );
});
