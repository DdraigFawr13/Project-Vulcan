import { describe, expect, it } from 'vitest';
import { edgeTo } from './offview.ts';

// A phone's clear view: 390 px wide, between a bar of 124 px and a band that starts at 600.
const view = { left: 0, top: 124, right: 390, bottom: 600 };

describe('the patch at the map edge', () => {
  it('is not there while the place is in the view', () => {
    for (const at of [
      { x: 0, y: 124 },
      { x: 195, y: 300 },
      { x: 390, y: 600 },
    ])
      expect(edgeTo(at, view)).toBeUndefined();
    // Under the bar is out of the view.
    expect(edgeTo({ x: 195, y: 60 }, view)).toBeDefined();
  });

  it('stands wholly in the clear view at the side the place lies, and points there', () => {
    const [east, north, west] = [
      edgeTo({ x: 2000, y: 332 }, view)!,
      edgeTo({ x: 195, y: -900 }, view)!,
      edgeTo({ x: -2000, y: 2527 }, view)!,
    ];
    expect(east).toEqual({ x: 356, y: 332, turn: 0 });
    expect([north.x, north.y]).toEqual([195, 158]);
    expect(north.turn).toBeCloseTo(-Math.PI / 2);
    expect(west.turn).toBeCloseTo((3 * Math.PI) / 4);
    for (const e of [east, north, west]) {
      expect(e.x).toBeGreaterThanOrEqual(34);
      expect(e.x).toBeLessThanOrEqual(356);
      expect(e.y).toBeGreaterThanOrEqual(158);
      // Clear of the book, the bell and the map over the band.
      expect(e.y).toBeLessThanOrEqual(506);
    }
  });
});
