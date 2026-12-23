import { describe, expect, it } from 'vitest';
import { edgeAt, skyAt } from './skytint.ts';

describe('the sky over the view', () => {
  it('leaves the middle clear and closes in at the corners', () => {
    expect(edgeAt(0.5, 0.41)).toBe(0);
    expect(edgeAt(1, 1)).toBeGreaterThan(0.8);
    expect(skyAt('ground', 0.5, 0.5).alpha).toBeLessThan(0.02);
  });
  it('is warm toward the sun and cool away from it', () => {
    const [sunward, away] = [skyAt('ground', 0.25, 0.2), skyAt('ground', 0.75, 0.8)];
    const warmth = ({ colour }: { colour: number }) => (colour >> 16) - (colour & 255);
    expect(warmth(sunward)).toBeGreaterThan(0);
    expect(warmth(away)).toBeLessThan(0);
  });
});
