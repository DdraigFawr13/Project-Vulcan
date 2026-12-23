// The stitched outline of a tapped thing (8U Slice 6), kept apart from Phaser so it can be tested.

/** Each stitch along a side `length` long, as [from, to]: whole ones, one at either end. */
export function stitches(length: number, long: number, gap: number): [number, number][] {
  const n = Math.max(1, Math.round((length + gap) / (long + gap)));
  const step = n > 1 ? (length - long) / (n - 1) : 0;
  return Array.from({ length: n }, (_, i) => [i * step, Math.min(length, i * step + long)]);
}
