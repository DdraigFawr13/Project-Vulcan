// A beast far bigger than a tile (P8 Slice 9): how it rises and lands, and what a tap on it finds.
import { describe, expect, it } from 'vitest';
import { boxOf, risen, tapped } from './great.ts';

const TILE = 32;
const at = (kind: string, x: number, y: number, up = 0, moving = false) => ({
  view: { kind, x, y, moving },
  x: x * TILE,
  y: y * TILE,
  up,
});

describe('a great beast', () => {
  it('holds in the air while the world has it flying, though its drawn way has caught up', () => {
    const flying = at('dragon', 10, 10, 1, true);
    expect(risen(flying, false, 200)).toBe(1);
    const landed = at('dragon', 10, 10, 1);
    expect(risen(landed, true, 200)).toBe(1);
    expect(risen(landed, false, 200)).toBeCloseTo(0.6);
    expect(risen({ ...landed, up: 0.1 }, false, 200)).toBe(0);
  });

  it('stands by its feet on its tile, and higher once it flies', () => {
    const down = boxOf(at('dragon', 10, 10));
    expect(down.y + down.h).toBe(11 * TILE);
    expect(down.x + down.w / 2).toBe(10.5 * TILE);
    expect(boxOf(at('dragon', 10, 10, 1)).y).toBeLessThan(down.y);
    expect(boxOf(at('deer', 10, 10, 1))).toEqual({ x: 320, y: 320, w: TILE, h: TILE });
  });

  it('is found by a tap on its body, but not in place of a small one under it', () => {
    const dragon = at('dragon', 10, 10);
    const deer = at('deer', 9, 9);
    expect(tapped([dragon, deer], 11, 8)).toBe(dragon);
    expect(tapped([dragon, deer], 9, 9)).toBe(deer);
    expect(tapped([dragon, deer], 10, 11)).toBeUndefined();
    expect(tapped([dragon, deer], 14, 10)).toBeUndefined();
  });
});
