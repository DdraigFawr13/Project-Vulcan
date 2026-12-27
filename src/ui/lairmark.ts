// The dragon's lair on the region map (P8 Slice 9, V-439 q1): an ember cave mouth with its name, or,
// where the lair is off the map, an arrow at the edge nearest it with the dragon's name. A picture
// only (GAME-02).
import type { DragonMark } from '../worker/index.ts';

type Box = readonly [number, number, number, number];
type Spot = readonly [number, number];
type Svg = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
) => SVGElementTagNameMap[K];

const EDGE = 12;

/** Where the way from `from` (on the map) to a lair at `to` off it meets the edge. */
function edgeOf(from: Spot, to: Spot, [w, h]: Spot): Spot {
  const reach = (a: number, b: number, most: number) =>
    b < EDGE ? (EDGE - a) / (b - a) : b > most - EDGE ? (most - EDGE - a) / (b - a) : 1;
  const t = Math.max(0, Math.min(reach(from[0], to[0], w), reach(from[1], to[1], h)));
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}

/** Draws `mark` with `svg` on a map of `w` by `h`: its lair at map px `to`, seen from the valley at
 * `from`, its name (`letter` px a letter) on a side clear of `boxes`; adds what it covers to them. */
export function lairMark(
  svg: Svg,
  mark: DragonMark,
  [from, to]: readonly [Spot, Spot],
  { w, h, letter, boxes }: { w: number; h: number; letter: number; boxes: Box[] },
): SVGGElement {
  const [cx, cy] = mark.onMap ? to : edgeOf(from, to, [w, h]);
  const g = svg('g', { class: 'lair', 'data-testid': 'lair', 'data-off': String(!mark.onMap) });
  if (mark.onMap)
    g.append(
      svg('path', { d: `M${cx - 9} ${cy + 6}V${cy}a9 9 0 0 1 18 0v6z`, class: 'mouth' }),
      svg('path', { d: `M${cx - 4} ${cy + 6}V${cy + 1}a4 4 0 0 1 8 0v5z`, class: 'dark' }),
    );
  else {
    const turn = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
    const at = `translate(${cx} ${cy}) rotate(${turn})`;
    g.append(svg('path', { d: 'M10 0L-5 -8L-1 0L-5 8z', transform: at, class: 'mouth' }));
  }
  boxes.push([cx - 10, cy - 10, cx + 10, cy + 8]);
  const words = mark.onMap ? mark.lair : mark.name;
  const long = words.length * letter;
  const within = (x: number) => Math.min(Math.max(x, long / 2 + 2), w - 2 - long / 2);
  // A little room is left round every other name and mark.
  const clear = ([a, b, c, d]: Box) =>
    b >= 1 &&
    d <= h - 1 &&
    boxes.every((o) => c + 3 < o[0] || a - 3 > o[2] || d + 1 < o[1] || b - 1 > o[3]);
  const boxAt = ([x, y]: Spot): Box => [x - long / 2, y - 9, x + long / 2, y + 3];
  const spots = [cy + 19, cy - 13, cy + 32, cy - 26].flatMap((y) =>
    [0, long / 2, -long / 2].map((aside): Spot => [within(cx + aside), y]),
  );
  const spot = spots.find((v) => clear(boxAt(v))) ?? [within(cx), cy > h / 2 ? cy - 13 : cy + 19];
  boxes.push(boxAt(spot));
  const name = svg('text', { x: spot[0], y: spot[1], 'text-anchor': 'middle', class: 'lab own' });
  name.textContent = words;
  g.append(name);
  return g;
}
