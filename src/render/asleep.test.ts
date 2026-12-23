// People lying on the map: a sleeper's head lands on the pillow, and a body on the ground lies across
// the middle of its tile, whoever tall they are.
import { describe, expect, it } from 'vitest';
import { lieAt } from './asleep.ts';

/** Where a point `up` px over the ground between the feet falls, once turned. */
function pointAt(on: Parameters<typeof lieAt>[0], tall: number, up: number) {
  const lie = lieAt(on, tall);
  const turn = (lie.angle * Math.PI) / 180;
  return { x: lie.x + Math.sin(turn) * up, y: lie.y - Math.cos(turn) * up };
}

describe('lieAt', () => {
  it.each([14, 33, 40, 54])('lays someone %i px tall on the pillow or the ground', (tall) => {
    const rows = lieAt('v', tall).rows!;
    const middle = tall - rows / 2;
    // The middle of the head on the pillow: north in one bed, west in the other.
    expect(pointAt('v', tall, middle)).toEqual({ x: 16, y: expect.closeTo(4) });
    expect(pointAt('h', tall, middle)).toEqual({ x: expect.closeTo(4), y: expect.closeTo(16) });
    for (const [on, side] of [
      ['west', -1],
      ['east', 1],
    ] as const) {
      expect(Math.abs(pointAt(on, tall, tall / 2).x - 16)).toBeLessThan(1);
      expect(Math.sign(pointAt(on, tall, tall).x - 16)).toBe(side);
      expect(lieAt(on, tall).rows).toBeUndefined();
    }
  });
});
