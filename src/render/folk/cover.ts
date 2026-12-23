// Which pixels a part covers: its path (the parts table's own commands: M L C Z, h v l and half
// circles) flattened to lines once and filled at map size in plain sums, with no canvas. A figure
// then costs well under a millisecond, and the tests can draw one without a browser.

/** Where a part's 60 by 90 box lies on the picture: a point u, v falls at x + sx u, y + sy v. */
export interface Placing {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

type Loop = number[];

/** Lines a curve or a half circle is cut into: at map size a part is a few pixels wide. */
const CUTS = 8;
/** Rows a pixel is sampled at, for how much of it a part covers. */
const SAMPLES = 4;
/** The most a path-by-path store holds; limbs make a new path for each way they are held. */
const KEPT = 3000;

const kept = new Map<string, Loop[]>();

function curve(to: Loop, x: number, y: number, c: readonly number[]): void {
  for (let i = 1; i <= CUTS; i += 1) {
    const [t, s] = [i / CUTS, 1 - i / CUTS];
    const [a, b, d, e] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    to.push(a * x + b * c[0]! + d * c[2]! + e * c[4]!, a * y + b * c[1]! + d * c[3]! + e * c[5]!);
  }
}

/** The half circle the table draws: `rx ry 0 1 0 dx 0`, under its chord going east, over it west. */
function half(to: Loop, x: number, y: number, ry: number, dx: number): void {
  for (let i = 1; i <= CUTS; i += 1) {
    const turn = (Math.PI * i) / CUTS;
    to.push(x + (dx / 2) * (1 - Math.cos(turn)), y + Math.sign(dx) * ry * Math.sin(turn));
  }
}

/** How many numbers each command takes. */
const TAKES: Readonly<Record<string, number>> = { M: 2, L: 2, l: 2, h: 1, v: 1, C: 6, a: 7 };

/** Where each command leaves the pen; the rest name the point they end at. */
type Go = (x: number, y: number, v: readonly number[]) => [number, number];
const GOES: Readonly<Record<string, Go>> = {
  h: (x, y, v) => [x + v[0]!, y],
  v: (x, y, v) => [x, y + v[0]!],
  l: (x, y, v) => [x + v[0]!, y + v[1]!],
  a: (x, y, v) => [x + v[5]!, y],
};
const toEnd: Go = (_x, _y, v) => [v.at(-2)!, v.at(-1)!];

/** The path's closed loops as x, y pairs. */
export function loopsOf(path: string): Loop[] {
  const have = kept.get(path);
  if (have) return have;
  const words = path.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const loops: Loop[] = [];
  let [loop, op, x, y]: [Loop, string, number, number] = [[], '', 0, 0];
  for (let i = 0; i < words.length;) {
    if (/[A-Za-z]/.test(words[i]!)) op = words[i++]!;
    if (op === 'Z') {
      [x, y] = [loop[0]!, loop[1]!];
      continue;
    }
    const n = TAKES[op];
    if (!n) throw new Error(`A part's path uses "${op}", which cover.ts cannot draw: ${path}`);
    const v = words.slice(i, i + n).map(Number);
    i += n;
    if (op === 'M') loops.push((loop = []));
    if (op === 'C') curve(loop, x, y, v);
    if (op === 'a') half(loop, x, y, v[1]!, v[5]!);
    [x, y] = (GOES[op] ?? toEnd)(x, y, v);
    if (op !== 'C' && op !== 'a') loop.push(x, y);
    // More numbers after a move are lines.
    if (op === 'M') op = 'L';
  }
  if (kept.size > KEPT) kept.clear();
  kept.set(path, loops);
  return loops;
}

/** Where the path's edges cross the row `at` down the picture: each x and which way it goes. */
function crossings(loops: readonly Loop[], p: Placing, at: number): [number, number][] {
  const out: [number, number][] = [];
  for (const loop of loops)
    for (let i = 0; i < loop.length; i += 2) {
      const j = (i + 2) % loop.length;
      const [y0, y1] = [p.y + p.sy * loop[i + 1]!, p.y + p.sy * loop[j + 1]!];
      if (y0 <= at === y1 <= at) continue;
      const [x0, x1] = [p.x + p.sx * loop[i]!, p.x + p.sx * loop[j]!];
      out.push([x0 + ((at - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1]);
    }
  return out.sort((a, b) => a[0] - b[0]);
}

/** Adds the span from `x0` to `x1` to a row of pixels, by how much of each it covers. */
function span(row: Float32Array, start: number, w: number, x0: number, x1: number): void {
  const [from, to] = [Math.max(0, x0), Math.min(w, x1)];
  for (let x = Math.floor(from); x < to; x += 1)
    row[start + x]! += (Math.min(to, x + 1) - Math.max(from, x)) / SAMPLES;
}

/** Fills `out` (`w` by `h`, all 0) with how much of each pixel the path covers, 0 to 1; returns the
 * first and last rows touched. */
export function cover(
  path: string,
  p: Placing,
  out: Float32Array,
  w: number,
  h: number,
): [number, number] {
  const loops = loopsOf(path);
  let [low, high] = [Infinity, -Infinity];
  for (const loop of loops)
    for (let i = 1; i < loop.length; i += 2) {
      low = Math.min(low, p.y + p.sy * loop[i]!);
      high = Math.max(high, p.y + p.sy * loop[i]!);
    }
  const [first, last] = [Math.max(0, Math.floor(low)), Math.min(h - 1, Math.floor(high))];
  for (let y = first; y <= last; y += 1)
    for (let k = 0; k < SAMPLES; k += 1) {
      let turns = 0;
      const met = crossings(loops, p, y + (k + 0.5) / SAMPLES);
      met.forEach(([x, way], i) => {
        if (turns) span(out, y * w, w, met[i - 1]![0], x);
        turns += way;
      });
    }
  return [first, last];
}
