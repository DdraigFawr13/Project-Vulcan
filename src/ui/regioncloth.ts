// The region sewn (8U Slice 5, docs/FIRELIT_CLOTH.md): the worker's raster as rows of thread in each
// biome's dye, lighter with height, then rivers as cords, peaks on the high ground, and a house or
// a temple for every place, its roof in its people's dye. A picture only (GAME-02).
import { content } from '../content/index.ts';
import type { RegionView } from '../worker/index.ts';

/** Canvas px per map unit (a raster cell); a phone shows a unit as 1.1 CSS px. */
const FINE = 3;
/** A thread's length and the step from row to row, in map units. */
const THREAD = 6;
const ROW = 1.9;

type Rgb = readonly [number, number, number];
/** Each biome's dye, by content biome id. */
const DYE: Readonly<Record<string, Rgb>> = {
  ocean: [47, 74, 107],
  coast: [63, 100, 128],
  lake: [77, 118, 144],
  tundra: [169, 165, 140],
  taiga: [79, 107, 87],
  'temperate-forest': [102, 116, 58],
  grassland: [154, 145, 72],
  steppe: [184, 154, 82],
  desert: [201, 167, 101],
  savanna: [176, 144, 74],
  jungle: [78, 104, 58],
  swamp: [85, 100, 63],
  alpine: [217, 207, 180],
};
const WATER = new Set(['ocean', 'coast', 'lake']);
const ROCK: Rgb = [139, 140, 134];
const NIGHT = '#170d10';
const RIVER = '#6fa0b8';
const STONE = '#8b8c86';
const SNOW = '#f0dfba';
const WALL = '#b7a27c';

/** Each people's dye, on the roofs of their places and in the legend. */
export const RACE_DYE: Readonly<Record<string, string>> = {
  Human: '#6d452b',
  Elf: '#4f8a63',
  Dwarf: '#547aa0',
  Orc: '#a13d26',
  Giant: '#7d5c94',
  Halfling: '#d3a02f',
  Goblin: '#8a8a34',
};

/** A steady 0 to 1 for a thread. */
const chance = (a: number, b: number): number =>
  ((Math.imul(a * 73 + b * 19349663 + 7, 668265263) >>> 8) % 1000) / 1000;

const mix = (a: Rgb, b: Rgb, t: number): Rgb =>
  [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * t) as unknown as Rgb;

/** Fills `d`, drawn on a 100 by 100 pattern at (`x`, `y`), `size` units wide, and stitches it round. */
function patch(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  d: string,
  dye: string,
) {
  const path = new Path2D(d);
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 100, size / 100);
  g.fillStyle = dye;
  g.fill(path);
  g.strokeStyle = NIGHT;
  g.lineWidth = 7;
  g.lineJoin = 'round';
  g.setLineDash([20, 5]);
  g.stroke(path);
  g.restore();
}

function ground(g: CanvasRenderingContext2D, view: RegionView): void {
  const { width, height, biome, height8 } = view.raster;
  const ids = content.biomes.biomes.map((b) => b.id);
  g.fillStyle = NIGHT;
  g.fillRect(0, 0, width, height);
  g.lineWidth = ROW * 0.95;
  g.lineCap = 'round';
  for (let r = 0; r * ROW < height; r += 1)
    for (let k = 0; k <= width / THREAD + 1; k += 1) {
      const [x, y] = [k * THREAD - (r % 3) * 2, r * ROW + ROW / 2];
      const at = (n: number, most: number) => Math.min(most - 1, Math.max(0, Math.floor(n)));
      const i = at(y, height) * width + at(x + THREAD / 2, width);
      const id = ids[biome[i]!]!;
      const high = height8[i]! / 255;
      let c = DYE[id] ?? ROCK;
      if (!WATER.has(id) && high > 0.5) c = mix(c, ROCK, Math.min(0.7, (high - 0.5) * 2));
      const dyed = (lit: number) =>
        `rgb(${c.map((v) => Math.min(255, Math.round(v * lit))).join(' ')})`;
      // The cloth shows, in shade, between one thread and the next.
      g.fillStyle = dyed(0.62);
      g.fillRect(x - ROW / 2, y - ROW / 2, THREAD, ROW);
      g.strokeStyle = dyed(0.84 + chance(k, r) * 0.28);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + THREAD - ROW, y);
      g.stroke();
    }
}

function rivers(g: CanvasRenderingContext2D, view: RegionView): void {
  const s = view.raster.scale;
  g.lineJoin = 'round';
  for (const { path } of view.rivers) {
    const line = new Path2D();
    path.forEach(([x, y], i) => line[i ? 'lineTo' : 'moveTo'](x * s + s / 2, y * s + s / 2));
    for (const [dye, wide, dash] of [
      [NIGHT, 3.6, []],
      [RIVER, 2.4, [5, 0.6]],
    ] as const) {
      g.strokeStyle = dye;
      g.lineWidth = wide;
      g.setLineDash([...dash]);
      g.stroke(line);
    }
    g.setLineDash([]);
  }
}

/** The highest ground above the mountain line, each peak clear of the last and of every place. */
function peaks(g: CanvasRenderingContext2D, view: RegionView): void {
  const { scale: s, width, height8 } = view.raster;
  const apart = 7;
  const taken = [...view.sites, ...view.valleys].map(({ x, y }) => [x, y] as const);
  const high = Array.from({ length: view.width * view.height }, (_, i) => {
    const [x, y] = [i % view.width, Math.floor(i / view.width)];
    return { x, y, h: height8[y * s * width + x * s]! / 255 };
  })
    .filter((c) => c.h > content.region.mountain && c.y > 1)
    .sort((a, b) => b.h - a.h || a.y - b.y || a.x - b.x);
  const kept: { x: number; y: number }[] = [];
  for (const c of high) {
    if (taken.some(([x, y]) => Math.abs(x - c.x) < apart && Math.abs(y - c.y) < 4)) continue;
    taken.push([c.x, c.y]);
    kept.push(c);
  }
  for (const { x, y } of kept.sort((a, b) => a.y - b.y)) {
    const [px, py] = [x * s + s / 2, y * s + s / 2];
    patch(g, px, py, 18, 'M8 84L50 10 92 84Z', STONE);
    patch(g, px, py, 18, 'M32 42L50 10 68 42 58 36 50 46 42 36Z', SNOW);
  }
}

/** A house with its people's roof; a temple stands white with a dark door. */
function places(g: CanvasRenderingContext2D, view: RegionView): void {
  const s = view.raster.scale;
  for (const site of view.sites) {
    const [x, y] = [site.x * s + s / 2, site.y * s + s / 2];
    const roof = RACE_DYE[site.race] ?? STONE;
    if (site.kind === 'temple') {
      patch(g, x, y, 20, 'M10 92h80v-42L50 8 10 50Z', SNOW);
      patch(g, x, y, 20, 'M38 92h24v-32h-24Z', roof);
    } else {
      patch(g, x, y, 20, 'M14 92h72v-44h-72Z', WALL);
      patch(g, x, y, 20, 'M4 52L50 8 96 52Z', roof);
    }
  }
}

/** The region on a canvas, for the names and markers that go over it (regionmap.ts). */
export function sewRegion(view: RegionView): HTMLCanvasElement {
  const { width, height } = view.raster;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width * FINE, height * FINE];
  canvas.setAttribute('aria-hidden', 'true');
  const g = canvas.getContext('2d')!;
  g.scale(FINE, FINE);
  ground(g, view);
  rivers(g, view);
  peaks(g, view);
  places(g, view);
  return canvas;
}
