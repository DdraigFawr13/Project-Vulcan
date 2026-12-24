// A person's picture for the map (8U Slice 8, docs/MAP_PEOPLE.md): the parts of a stance laid down
// one art pixel to a map pixel, hard edged, each lit from the north-west, with one dark outline
// round the whole and a soft shadow at the feet. Plain pixels: whoever shows it makes the texture.
import { cover, type Placing } from './cover.ts';

/** The picture everyone is drawn on, and the ground between their feet on it. */
export const SHEET = { w: 72, h: 76, x: 36, y: 70 } as const;

/** A part where it lies on the picture. A `limb` is shaded along its sides only; a `flat` part not
 * at all; an open `eye` is never one row tall, or a small child looks asleep. */
export interface Laid {
  path: string;
  dye: string;
  at: Placing;
  flat?: boolean | undefined;
  limb?: boolean;
  eye?: boolean;
}

/** The picture cut to what is drawn: its corner on the sheet, its size and its RGBA pixels. */
export interface Picture {
  x: number;
  y: number;
  w: number;
  h: number;
  pixels: Uint8ClampedArray<ArrayBuffer>;
}

type Rgb = readonly [number, number, number];
const INK: Rgb = [28, 18, 24];
/** The pale rim round someone seen from far off, and its width: thinner, it breaks up out there. */
const RIM = { rgb: [226, 208, 176], wide: 2 } as const;
/** The soft shadow: its colour with its strength, and half its width and height for a human. */
const SHADOW = { rgba: [16, 8, 20, 97], rx: 10.5, ry: 3.4 } as const;
/** How much of a pixel a part must cover to have it; the most covered one counts from `SPECK`. */
const ENOUGH = 0.463;
const SPECK = 0.157;

const { w: W, h: H }: { w: number; h: number } = SHEET;
const amount = new Float32Array(W * H);
const mask = new Uint8Array(W * H);

const rgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const deep = (c: Rgb): Rgb => c.map((v, i) => v * 0.66 + INK[i]! * 0.204) as unknown as Rgb;
const pale = (c: Rgb): Rgb => c.map((v) => v + (255 - v) * 0.16) as unknown as Rgb;

/** Marks in `mask` the pixels a part has; its first and last rows (none: first past last). */
function maskOf(part: Laid): [number, number] {
  const [first, last] = cover(part.path, part.at, amount, W, H);
  let [any, most, best] = [false, SPECK, -1];
  for (let i = first * W; i < (last + 1) * W; i += 1) {
    if (amount[i]! > most) [most, best] = [amount[i]!, i];
    if (amount[i]! > ENOUGH) any = true;
    mask[i] = amount[i]! > ENOUGH ? 1 : 0;
    amount[i] = 0;
  }
  // Too thin to fill any pixel, it still shows as a speck.
  if (!any && best >= 0) mask[best] = 1;
  return [first, last];
}

/** Gives an eye one row tall a second row under it; the new last row. */
function openEye(first: number, last: number): number {
  const rows: number[] = [];
  for (let y = first; y <= last; y += 1)
    if (mask.subarray(y * W, (y + 1) * W).includes(1)) rows.push(y);
  if (rows.length !== 1) return last;
  const y = rows[0]!;
  mask.copyWithin((y + 1) * W, y * W, (y + 1) * W);
  return Math.max(last, y + 1);
}

/** The shade of a pixel by which of its sides are the part's edge. */
function shadeOf(i: number, limb: boolean | undefined): 'deep' | 'pale' | 'mid' {
  const [left, right] = [!mask[i - 1], !mask[i + 1]];
  if (limb && left !== right) return 'deep';
  if (right || !mask[i + W]) return 'deep';
  return left || !mask[i - W] ? 'pale' : 'mid';
}

function lay(px: Uint8ClampedArray, part: Laid, dyes: Readonly<Record<string, string>>): void {
  const [first, low] = maskOf(part);
  const last = part.eye ? openEye(first, low) : low;
  const mid = rgb(dyes[part.dye]!);
  const shades = { mid, deep: deep(mid), pale: pale(mid) };
  for (let i = first * W; i < (last + 1) * W; i += 1) {
    if (!mask[i]) continue;
    const c = part.flat ? mid : shades[shadeOf(i, part.limb)];
    const k = i * 4;
    [px[k], px[k + 1], px[k + 2], px[k + 3]] = [c[0], c[1], c[2], 255];
  }
  mask.fill(0, Math.max(0, first * W), (last + 1) * W);
}

/** One line round the whole figure as it is so far. */
function outline(px: Uint8ClampedArray, c: Rgb): void {
  const full = mask;
  for (let i = 0; i < W * H; i += 1) full[i] = px[i * 4 + 3] ? 1 : 0;
  for (let i = 0; i < W * H; i += 1)
    if (!full[i] && (full[i - 1] || full[i + 1] || full[i - W] || full[i + W]))
      px.set([...c, 255], i * 4);
  full.fill(0);
}

/** The soft shadow on the ground, `wide` times a human's, where the figure is not. */
function shade(px: Uint8ClampedArray, wide: number): void {
  const [rx, ry] = [SHADOW.rx * wide, SHADOW.ry];
  for (let y = Math.floor(SHEET.y - ry); y <= SHEET.y + ry; y += 1)
    for (let x = Math.floor(SHEET.x - rx); x < SHEET.x + rx; x += 1) {
      const far = ((x + 0.5 - SHEET.x) / rx) ** 2 + ((y + 1 - SHEET.y) / ry) ** 2;
      const i = (y * W + x) * 4;
      if (far <= 1 && !px[i + 3]) px.set(SHADOW.rgba, i);
    }
}

function trim(px: Uint8ClampedArray): Picture {
  let [x0, y0, x1, y1] = [W, H, 0, 0];
  for (let i = 0; i < W * H; i += 1) {
    if (!px[i * 4 + 3]) continue;
    const [x, y] = [i % W, Math.floor(i / W)];
    [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
  }
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
  const pixels = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    const from = ((y0 + y) * W + x0) * 4;
    pixels.set(px.subarray(from, from + w * 4), y * w * 4);
  }
  return { x: x0, y: y0, w, h, pixels };
}

/** Takes the colour out of everything: the dead. */
function drain(px: Uint8ClampedArray): void {
  for (let k = 0; k < px.length; k += 4)
    if (px[k + 3])
      px.fill((px[k]! * 0.3 + px[k + 1]! * 0.5 + px[k + 2]! * 0.2) * 0.75 + 20, k, k + 3);
}

/** Draws the parts in order, in these dyes; `shadow` is how broad theirs is beside a human's, none
 * for someone lying down; the `dead` are grey, and a `rim` runs round the dark outline. */
export function paint(
  parts: readonly Laid[],
  dyes: Readonly<Record<string, string>>,
  shadow: number | undefined,
  { dead, rim }: { dead?: boolean; rim?: boolean | undefined } = {},
): Picture {
  const px = new Uint8ClampedArray(W * H * 4);
  for (const part of parts) lay(px, part, dyes);
  outline(px, INK);
  if (dead) drain(px);
  for (let k = 0; rim && k < RIM.wide; k += 1) outline(px, RIM.rgb);
  if (shadow) shade(px, shadow);
  return trim(px);
}
