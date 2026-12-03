// The way from the green (P3.7): where the camp sits in a clearing, the only ground for a house
// may lie past trees. The colony counts the fewest trees to fell to walk from the green to each
// tile (a 0-1 search, four sides a step), so a site's score can include clearing its way in and
// the felling marks can cover those trees too.
import type { EngineContent, WorldState } from '../core/index.ts';
import { walkAt, type Spot } from '../paths/index.ts';

/** A footprint: the rectangle's top-left tile and size. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A chosen site: the footprint, its door, what it costs to clear and why it won. */
export interface Site extends Rect {
  door: Spot;
  rise: number;
  far: number;
  trees: number[];
  /** Sited by a remembered flood (floodline.ts): above its line, or below with nothing free. */
  flood?: FloodNote;
}

/** A remembered flood: its top line, cm over the banks, year, the eldest who saw it, and whether
 * a site stands below it. */
export interface FloodNote {
  below: boolean;
  line: number;
  over: number;
  who: string;
  year: number;
}

export const inRect = (r: Rect, x: number, y: number): boolean =>
  x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

/** Whether (x, y) is on the rectangle's edge, where its walls and door stand. */
export const onEdge = (r: Rect, x: number, y: number): boolean =>
  inRect(r, x, y) && (x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1);

export interface Way {
  /** Trees to fell to reach each surface tile from the green, -1 where none would do. */
  trees: Int32Array;
  /** The tile each was reached from, -1 at the green. */
  from: Int32Array;
}

export const isTreeAt = (world: WorldState, content: EngineContent, i: number): boolean => {
  const f = world.map.features[i]!;
  const kind = f ? content.features[f - 1]!.kind : '';
  return kind === 'tree' || kind === 'log';
};

let scratch = { queue: new Int32Array(0), done: new Uint8Array(0) };

/** The deque and done marks for a map of `n` tiles, kept between searches (only what a search
 * writes is read, and the marks are cleared). */
function scratchOf(n: number) {
  if (scratch.done.length !== n)
    scratch = { queue: new Int32Array(8 * n), done: new Uint8Array(n) };
  else scratch.done.fill(0);
  return scratch;
}

/** The fewest trees between the green and every surface tile, going round `block` if given. */
export function wayFrom(world: WorldState, content: EngineContent, green: Spot, block?: Rect): Way {
  const map = world.map;
  const n = map.width * map.height;
  const trees = new Int32Array(n).fill(-1);
  const from = new Int32Array(n).fill(-1);
  const start = green.y * map.width + green.x;
  // A deque as an array with a moving head: a step onto a tree goes to the back, else the front.
  const { queue, done } = scratchOf(n);
  let head = 4 * n;
  let tail = 4 * n;
  queue[tail++] = start;
  trees[start] = 0;
  const w = map.width;
  // The four sides in the order they are tried: east, west, south, north.
  const sides = [1, -1, w, -w];
  while (head < tail) {
    const i = queue[head++]!;
    if (done[i]) continue;
    done[i] = 1;
    const x = i % w;
    const y = (i - x) / w;
    for (let k = 0; k < 4; k += 1) {
      const nx = k === 0 ? x + 1 : k === 1 ? x - 1 : x;
      const ny = k === 2 ? y + 1 : k === 3 ? y - 1 : y;
      if (nx < 0 || ny < 0 || nx >= w || ny >= map.height) continue;
      const j = i + sides[k]!;
      if (block && inRect(block, nx, ny)) continue;
      const tree = isTreeAt(world, content, j);
      if (!tree && !walkAt(content, map, 0, j)) continue;
      if (tree) {
        const kind = content.terrain.kinds[map.tiles[j]!]!;
        if (kind.water || kind.solid) continue;
      }
      const cost = trees[i]! + (tree ? 1 : 0);
      if (trees[j]! >= 0 && trees[j]! <= cost) continue;
      trees[j] = cost;
      from[j] = i;
      if (tree) queue[tail++] = j;
      else queue[--head] = j;
    }
  }
  return { trees, from };
}

/** The tiles on the way from the green to tile `i`, the tile first and the green last. */
export function wayTo(way: Way, i: number): number[] {
  const out: number[] = [];
  for (let k = i; k >= 0; k = way.from[k]!) out.push(k);
  return out;
}
