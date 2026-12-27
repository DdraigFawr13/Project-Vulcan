// Where the map's edge points to a place off the view (P8 Slice 10, V-440 q1). Arithmetic alone:
// the view is what the bar and the band leave clear, in screen px.

/** Screen px a sheet covers of the map, from the right and from the bottom. */
export interface Cover {
  right: number;
  bottom: number;
}

/** The round patch is 48 px: its middle keeps this far from the edges, with room for its point. */
const REACH = 34;
/** And this far over the band: the book, the bell and the map stand there. */
const OVER_BUTTONS = 94;

/** Where the patch stands and which way it points (radians, 0 east) for a place at (x, y) on
 * screen, on the line to it from the middle of where it may stand; undefined while it is in it. */
export function edgeTo(
  at: { x: number; y: number },
  view: { left: number; top: number; right: number; bottom: number },
): { x: number; y: number; turn: number } | undefined {
  const { left, top, right, bottom } = view;
  if (at.x >= left && at.x <= right && at.y >= top && at.y <= bottom) return undefined;
  const [low, high] = [top + REACH, Math.max(top + REACH + 1, bottom - OVER_BUTTONS)];
  const [mx, my] = [(left + right) / 2, (low + high) / 2];
  const [dx, dy] = [at.x - mx, at.y - my];
  const [w, h] = [Math.max(1, (right - left) / 2 - REACH), (high - low) / 2];
  // How far along the line the first edge is met.
  const k = Math.min(w / Math.abs(dx || 1e-9), h / Math.abs(dy || 1e-9));
  return { x: Math.round(mx + dx * k), y: Math.round(my + dy * k), turn: Math.atan2(dy, dx) };
}
