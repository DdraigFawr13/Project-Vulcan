import { describe, expect, it } from 'vitest';
import { inSpan, viewOf } from './view.ts';

describe('viewOf', () => {
  it('zooms about the middle of the screen', () => {
    const cam = { width: 400, height: 800, scrollX: 100, scrollY: 50 };
    expect(viewOf({ ...cam, zoom: 1 })).toEqual({ x: 100, y: 50, w: 400, h: 800 });
    expect(viewOf({ ...cam, zoom: 2 })).toEqual({ x: 200, y: 250, w: 200, h: 400 });
  });
});

describe('inSpan', () => {
  it('keeps a picture that may touch the view from either side, whatever its origin', () => {
    expect([60, 100, 340].map((at) => inSpan(at, 40, 100, 300))).toEqual([true, true, true]);
    expect([59, 341].map((at) => inSpan(at, 40, 100, 300))).toEqual([false, false]);
  });
});
