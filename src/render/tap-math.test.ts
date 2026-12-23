import { describe, expect, it } from 'vitest';
import { stitches } from './tap-math.ts';

describe('the stitched outline of a tapped thing', () => {
  it('has a whole stitch at either end of a side, none past it, with gaps between', () => {
    for (const length of [20, 36, 100, 292]) {
      const all = stitches(length, 8, 5);
      expect(all[0]).toEqual([0, 8]);
      expect(all.at(-1)![1]).toBeCloseTo(length);
      all.slice(1).forEach(([from], i) => expect(from).toBeGreaterThan(all[i]![1]));
    }
  });
  it('draws one stitch, no longer than the side, on a side shorter than a stitch', () => {
    expect(stitches(5, 8, 5)).toEqual([[0, 5]]);
  });
});
