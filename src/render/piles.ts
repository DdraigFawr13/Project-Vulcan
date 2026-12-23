// People standing on one tile are drawn side by side (V-413): in rows of a square-ish grid, every
// other row set over so faces show between the shoulders before them. The picture alone moves.

/** Map px between two people of a row, between rows, and how far odd rows are set over. */
const [ACROSS, DOWN, OVER] = [23, 17, 9];

/** Where the `i`th of `n` people on a tile stands from its middle, in map px, the back row first. */
export function placeInPile(i: number, n: number): { x: number; y: number } {
  if (n < 2) return { x: 0, y: 0 };
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const row = Math.floor(i / cols);
  // The last row may be short: it stands in the middle too.
  const wide = row === rows - 1 ? n - row * cols : cols;
  const over = rows > 1 ? (row % 2 ? OVER : -OVER) / 2 : 0;
  return {
    x: Math.round(((i % cols) - (wide - 1) / 2) * ACROSS + over),
    y: Math.round((row - (rows - 1) / 2) * DOWN),
  };
}

/** Each stander's place from their tile's middle: those on one tile, in id order. */
export function pilesOf(
  standing: readonly { id: number; tile: string }[],
): Map<number, { x: number; y: number }> {
  const tiles = new Map<string, number[]>();
  for (const { id, tile } of standing) {
    const ids = tiles.get(tile);
    if (ids) ids.push(id);
    else tiles.set(tile, [id]);
  }
  const places = new Map<number, { x: number; y: number }>();
  for (const ids of tiles.values())
    ids.sort((a, b) => a - b).forEach((id, i) => places.set(id, placeInPile(i, ids.length)));
  return places;
}
