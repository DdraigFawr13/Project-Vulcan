// People on one tile are drawn side by side: nobody's face behind another's, all near the tile.
import { describe, expect, it } from 'vitest';
import { pilesOf } from './piles.ts';

const crowd = (n: number) => Array.from({ length: n }, (_, i) => ({ id: n - i, tile: '3,4' }));

describe('pilesOf', () => {
  it('leaves someone alone on their tile in its middle', () => {
    const places = pilesOf([
      { id: 1, tile: '3,4' },
      { id: 2, tile: '4,4' },
    ]);
    expect([...places.values()]).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]);
  });

  it.each([2, 3, 5, 8, 11])('sets %i on one tile apart, about its middle', (n) => {
    const at = [...pilesOf(crowd(n)).entries()];
    for (const [id, a] of at)
      for (const [other, b] of at)
        if (id < other)
          expect(Math.abs(a.x - b.x) >= 14 || Math.abs(a.y - b.y) >= 17, `${id}, ${other}`).toBe(
            true,
          );
    const mean = (f: (p: { x: number; y: number }) => number) =>
      at.reduce((sum, [, p]) => sum + f(p), 0) / n;
    expect(Math.abs(mean((p) => p.x))).toBeLessThan(6);
    expect(Math.abs(mean((p) => p.y))).toBeLessThan(10);
  });

  it('gives each the same place whatever order they are told in', () => {
    const told = crowd(6);
    expect(pilesOf([...told].reverse())).toEqual(new Map(pilesOf(told)));
  });
});
