// The band's figures (8U Slice 3): a person's parts put together for their people and age, then sewn
// on a canvas in laid thread with a stitched edge. A figure is drawn once for a look and kept.
import type { PersonView } from '../worker/index.ts';
import {
  BODY,
  breadthOf,
  DWARF_BODY,
  dyesOf,
  feetOf,
  headOf,
  HEADS,
  heightOf,
  isChild,
  lookOf,
  markParts,
  TOYS,
  worn,
  type Look,
  type Part,
} from '../render/folk/index.ts';

/** Parts sewn with one stretch: scaled by `sx`, `sy` about a point, then moved down by `dy`. */
export interface Piece {
  parts: readonly Part[];
  sx: number;
  sy: number;
  x: number;
  y: number;
  dy: number;
}

/** The figure of `l`: body, then head, then a child's plaything. */
export function figureOf(l: Look): Piece[] {
  const feet = feetOf(l);
  const body = worn(l.race === 'dwarf' ? DWARF_BODY : BODY, l);
  const head = [...worn(HEADS[l.race], l), ...markParts(l, 's')];
  const [wide, big] = [breadthOf(l), headOf(l)];
  if (!isChild(l))
    return [
      { parts: body, sx: wide, sy: 1, x: 30, y: 0, dy: 0 },
      { parts: head, sx: big, sy: big, x: 30, y: 38, dy: 0 },
    ];
  // A child's body is short and slight under a big round head.
  const short = 0.74;
  const dy = feet - (feet - 36) * short - 36;
  return [
    { parts: body, sx: wide * 0.86, sy: short, x: 30, y: feet, dy: 0 },
    { parts: head, sx: big * 1.24, sy: big * 1.24, x: 30, y: 36, dy },
    { parts: TOYS[l.id % TOYS.length]!, sx: 1, sy: 1, x: 0, y: 0, dy: 0 },
  ];
}

/** The slot's picture in CSS px: its size, the ground line the feet stand on, px per box unit. */
export const FIGURE = { w: 104, h: 124, ground: 120, scale: 1.18 } as const;

/** Px per box unit for `l`: a giant's head touches the top edge and goes no higher. */
const scaleOf = (l: Look): number =>
  Math.min(FIGURE.scale * heightOf(l), (FIGURE.ground - 2) / (feetOf(l) - 4));

/** How far down the picture the top of the head is, in CSS px: short screens show from there. */
export const headTop = (l: Look): number => {
  const head = figureOf(l)[1]!;
  const top = head.y + (4 - head.y) * head.sy + head.dy;
  return Math.max(0, FIGURE.ground - (feetOf(l) - top) * scaleOf(l));
};

/** The middle of each part of the body in the 60 by 90 box; their left is our right. */
const PARTS: Readonly<Record<string, readonly [number, number]>> = {
  head: [30, 14],
  body: [30, 50],
  'left-arm': [43, 50],
  'right-arm': [17, 50],
  'left-leg': [35, 82],
  'right-leg': [25, 82],
};

/** Where a part of the body stands on the picture of `p`, as shares of its width and height. */
export function partAt(p: PersonView, part: string): [number, number] {
  const look = lookOf(p);
  const [px, py] = PARTS[part] ?? PARTS['body']!;
  const at = figureOf(look)[part === 'head' ? 1 : 0]!;
  const x = at.x + (px - at.x) * at.sx - 30;
  const y = at.y + (py - at.y) * at.sy + at.dy - feetOf(look);
  const k = scaleOf(look);
  return [0.5 + (x * k) / FIGURE.w, (FIGURE.ground + y * k) / FIGURE.h];
}

let threads: HTMLCanvasElement | undefined;

/** Laid thread as light and dark strokes over any dye: one tile, turned to each part's direction. */
function threadTile(): HTMLCanvasElement {
  if (threads) return threads;
  const [w, rows, st, len] = [48, 24, 4, 16];
  const tile = document.createElement('canvas');
  [tile.width, tile.height] = [w, rows * st];
  const g = tile.getContext('2d')!;
  g.lineWidth = st * 0.86;
  for (let r = 0; r < rows; r += 1)
    for (let k = -1; k <= w / len; k += 1) {
      const n = Math.imul(r * 31 + ((k + 3) % 3) * 7 + 5, 668265263) >>> 0;
      const shade = ((n >>> 8) % 100) / 100 - 0.5;
      g.strokeStyle =
        shade > 0 ? `rgba(255,255,255,${shade * 0.3})` : `rgba(0,0,0,${-shade * 0.3})`;
      const x = k * len + ((r % 3) * len) / 3;
      g.beginPath();
      g.moveTo(x + 1, r * st + st / 2);
      g.lineTo(x + len - 1, r * st + st / 2);
      g.stroke();
      // The gap between two threads.
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(x, r * st + st - 0.6, len, 0.6);
    }
  threads = tile;
  return tile;
}

/** Sews `l` with its feet at (0, 0) of `g`, `k` px a box unit. */
function sew(g: CanvasRenderingContext2D, l: Look, k: number): void {
  const dyes = dyesOf(l);
  const pattern = g.createPattern(threadTile(), 'repeat')!;
  g.lineJoin = 'round';
  for (const { parts, sx, sy, x, y, dy } of figureOf(l)) {
    g.save();
    g.scale(k, k);
    g.translate(x - 30, y - feetOf(l) + dy);
    g.scale(sx, sy);
    g.translate(-x, -y);
    for (const [d, dye, thread, flat] of parts) {
      const path = new Path2D(d);
      g.fillStyle = dyes[dye]!;
      g.fill(path);
      // Threads keep one width on the screen, whatever the part's stretch.
      pattern.setTransform(new DOMMatrix().rotate(thread).scale(0.42 / k));
      g.fillStyle = pattern;
      g.fill(path);
      if (flat) continue;
      g.strokeStyle = dyes['dark']!;
      g.lineWidth = 1.5 / k;
      g.setLineDash([4.4 / k, 0.9 / k]);
      g.stroke(path);
      g.setLineDash([]);
    }
    g.restore();
  }
}

/** Pictures by what they show, so a figure is sewn once; the last KEEP used, as people come, grow
 * up and go. */
const kept = new Map<string, HTMLCanvasElement>();
const KEEP = 160;

/** The picture of `p` standing in the band, for the screen's own pixels, `zoom` times as big. */
export function figure(p: PersonView, zoom = 1): { canvas: HTMLCanvasElement; head: number } {
  const look = lookOf(p);
  const key = JSON.stringify([look, zoom]);
  const have = kept.get(key);
  if (have) {
    kept.delete(key);
    kept.set(key, have); // now the newest
    return { canvas: have, head: headTop(look) };
  }
  const ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1)) * zoom;
  const canvas = document.createElement('canvas');
  canvas.className = 'sewn';
  canvas.setAttribute('aria-hidden', 'true');
  [canvas.width, canvas.height] = [FIGURE.w * ratio, FIGURE.h * ratio];
  const g = canvas.getContext('2d');
  if (g) {
    g.scale(ratio, ratio);
    g.translate(FIGURE.w / 2, FIGURE.ground);
    sew(g, look, scaleOf(look));
  }
  kept.set(key, canvas);
  if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
  return { canvas, head: headTop(look) };
}

/** A person standing on a card or a page, in a figure of its own: the band keeps its canvases. */
export function standing(p: PersonView, zoom: number): HTMLElement {
  const stand = document.createElement('span');
  stand.className = 'stands';
  const { canvas, head } = figure(p, zoom);
  stand.style.setProperty('--head', `${head / FIGURE.h}`);
  stand.append(canvas);
  return stand;
}

/** A person's face in a ring, cut from their figure: a canvas of `size` CSS px. */
export function face(p: PersonView, size = 42): HTMLCanvasElement {
  const { canvas, head } = figure(p);
  const ratio = canvas.width / FIGURE.w;
  const small = document.createElement('canvas');
  small.className = 'face';
  small.setAttribute('aria-hidden', 'true');
  [small.width, small.height] = [size * ratio, size * ratio];
  small.style.setProperty('--size', `${size}px`);
  // From just over the hair to the shoulders; a child's head is as big as a grown one's.
  const cut = 58;
  small
    .getContext('2d')
    ?.drawImage(
      canvas,
      ((FIGURE.w - cut) / 2) * ratio,
      (head - 5) * ratio,
      cut * ratio,
      cut * ratio,
      ...([0, 0, small.width, small.height] as const),
    );
  return small;
}
