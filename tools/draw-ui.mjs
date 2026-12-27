// Draws the Firelit cloth pieces (docs/UI_STYLE.md, V-397): the weave, a clear sheet of light and
// dark threads laid over any dye, so one image makes every cloth; the stitches that sew a patch
// down, plain and lit; the woven band along a page's edge; the knot on a bar's thread; the cord a
// lever's knob slides on, and the knob; the book, bell and map sewn on the map's round buttons;
// a picture of each good (ui-goods.mjs); and the boards of the hall wall (draw-boards.mjs). Each is
// its own small PNG because CSS tiles them or cuts them into nine for borders. art/src/ui/ is the
// source and public/art/ui/ the copy the page loads. Drawn at 2 art px to 1 CSS px, baked here so
// a phone never weaves cloth while playing. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, root } from './lib.mjs';
import { createImage, encodePng } from './png.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { noise } from './draw-nature.mjs';
import { GOODS } from './ui-goods.mjs';
import { drawBoards } from './draw-boards.mjs';

const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

function canvas(width, height) {
  const image = createImage(width, height);
  const put = (x, y, [r, g, b], a = 255) => {
    const [i, j] = [((x % width) + width) % width, ((y % height) + height) % height];
    image.data.set([r, g, b, Math.round(a)], (j * width + i) * 4);
  };
  return { image, put };
}

/** The weave: rows of short threads, each a little lighter or darker than the dye under it, with
 * a dark gap where one row meets the next. Seamless both ways. White stays faint, so text keeps
 * its contrast on the lightest thread (tools/tests/cloth.test.ts). */
function weave() {
  const [width, height, rows, long] = [320, 224, 64, 20];
  const s = canvas(width, height);
  for (let r = 0; r < rows; r++) {
    const top = Math.floor(r * 3.5);
    const next = Math.floor((r + 1) * 3.5);
    for (let k = 0; k < width / long; k++) {
      const from = k * long + (r % 3) * 7 + Math.floor(noise(51, k, r) * 5);
      // Neighbouring threads lean the same way, which reads as cloth rather than speckle.
      const lean = noise(52, k >> 1, r >> 2) * 0.4 + noise(53, k, r) * 0.6;
      const step = Math.round((lean - 0.55) * 14);
      const [tone, alpha] = step > 0 ? [WHITE, step * 3] : [BLACK, -step * 9];
      const deep = Math.round(noise(55, k, r) * 4) * 10;
      for (let x = 0; x < long + 4; x++)
        for (let y = top; y < next; y++) {
          const gap = y === top || x === 0;
          s.put(from + x, y, gap ? BLACK : tone, gap ? 26 + deep : alpha);
        }
    }
  }
  return s.image;
}

/** Stitches round a patch, cut 20 px in from each side: a frayed dark hem, then dashes. */
function stitches(thread, hem) {
  const size = 64;
  const s = canvas(size, size);
  for (let i = 0; i < size; i++)
    for (const [x, y] of [
      [i, 0],
      [i, size - 1],
      [0, i],
      [size - 1, i],
      [i, 1],
      [i, size - 2],
      [1, i],
      [size - 2, i],
    ])
      s.put(x, y, hem, 200);
  // Dashes of 9 px and gaps of 3 from the corner's end, so the middle 24 px repeats without a seam.
  for (let i = 4; i < size - 4; i++) {
    if ((i - 20 + 24) % 12 >= 9) continue;
    for (const deep of [4, 5, 6]) {
      const shade = deep === 6 ? 150 : 255;
      s.put(i, deep, thread, shade);
      s.put(i, size - 1 - deep, thread, shade);
      s.put(deep, i, thread, shade);
      s.put(size - 1 - deep, i, thread, shade);
    }
  }
  return s.image;
}

/** The woven band: a row of diamonds between two plain rows, 16 stitches to the repeat. */
function band([ground, diamond, line, eye]) {
  const s = canvas(32, 18);
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 16; i++) {
      const far = Math.abs(i - 8) + Math.abs(j - 4);
      let c = ground;
      if (j === 0 || j === 8) c = line;
      else if (far < 2) c = eye;
      else if (far < 4) c = diamond;
      else if (far % 4 === 0) c = line;
      const dim = 0.82 + noise(54, i, j) * 0.18;
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++)
          s.put(
            i * 2 + x,
            j * 2 + y,
            c.map((v) => Math.round(v * dim * (y ? 0.86 : 1))),
          );
    }
  return s.image;
}

/** An SVG path's outline as rings of points: M, L, C and Z, in absolute numbers. */
function outline(d) {
  const rings = [];
  let at = [0, 0];
  for (const [, op, rest] of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    if (op === 'M') rings.push([(at = [n[0], n[1]])]);
    for (let i = op === 'M' ? 2 : 0; op !== 'C' && op !== 'Z' && i < n.length; i += 2)
      rings.at(-1).push((at = [n[i], n[i + 1]]));
    for (let i = 0; op === 'C' && i < n.length; i += 6) {
      const [from, p] = [at, n.slice(i, i + 6)];
      for (let k = 1; k <= 12; k++) {
        const [t, u] = [k / 12, 1 - k / 12];
        const on = (a) =>
          u ** 3 * from[a] + 3 * u * u * t * p[a] + 3 * u * t * t * p[2 + a] + t ** 3 * p[4 + a];
        rings.at(-1).push([on(0), on(1)]);
      }
      at = [p[4], p[5]];
    }
  }
  return rings;
}

/** Whether (x, y) lies in the rings (even-odd), and how far it is from their nearest edge. */
function within(rings, x, y) {
  let [inside, near] = [false, Infinity];
  for (const ring of rings)
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      const long = (bx - ax) ** 2 + (by - ay) ** 2;
      const t =
        long && Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long));
      near = Math.min(near, Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y));
    });
  return { inside, near };
}

/** A picture sewn from cut patches on a 100 by 100 pattern, each with a dark hem, as threads that
 * run one way; clear outside them. The three on the map's round buttons (8U Slice 3). */
function sewn(patches, hem, size = 60) {
  const s = canvas(size, size);
  const cut = patches.map(([d, dye]) => {
    const rings = outline(d);
    const [xs, ys] = [0, 1].map((a) => rings.flat().map((at) => at[a]));
    // Nothing of a patch, hem and all, lies further out than this.
    const box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return [rings, dye, box];
  });
  const fine = 3;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let k = 0; k < fine * fine; k++) {
        const at = (n, part) => ((n + (part + 0.5) / fine) * 100) / size;
        const [px, py] = [at(x, k % fine), at(y, Math.floor(k / fine))];
        let c;
        for (const [rings, dye, [left, right, top, foot]] of cut) {
          if (px < left - 2 || px > right + 2 || py < top - 2 || py > foot + 2) continue;
          const { inside, near } = within(rings, px, py);
          if (inside)
            c = near < 2.2 ? hem : dye.map((v) => v * (0.86 + noise(56, x, y >> 1) * 0.14));
          else if (near < 1.6) c = hem;
        }
        if (c) c.concat(1).forEach((v, i) => (sum[i] += v));
      }
      const n = sum[3];
      if (n)
        s.put(
          x,
          y,
          sum.slice(0, 3).map((v) => Math.round(v / n)),
          (255 * n) / fine ** 2,
        );
    }
  return s.image;
}

/** The book, the bell and the map, cut as drawn for Slice 2's round. */
function roundels(p) {
  const [cream, wood, ember] = [p['cloth cream'], p['cloth wood'], p['cloth ember']];
  const text = (x, y, by) =>
    `M${x} ${y}C${x + 10} ${y - 3} ${x + 18} ${y - 2} ${x + 26} ${y + 3 * by}L${x + 26} ${y + 5 + 3 * by}C${x + 18} ${y + 3} ${x + 10} ${y + 2} ${x} ${y + 5}Z`;
  return {
    book: [
      [
        'M6 22C22 14 40 16 50 26C60 16 78 14 94 22L94 82C78 74 60 76 50 86C40 76 22 74 6 82Z',
        cream,
      ],
      ['M47 26L53 26 53 84 47 84Z', wood],
      ...[34, 50].flatMap((y) => [
        [text(15, y, 1), ember],
        [text(59, y, 0), ember],
      ]),
    ],
    bell: [
      ['M41 82C41 94 59 94 59 82Z', wood],
      [
        'M50 6C54 6 57 9 57 14C74 18 78 36 80 58C82 68 88 72 92 78L8 78C12 72 18 68 20 58C22 36 26 18 43 14C43 9 46 6 50 6Z',
        p['cloth weld'],
      ],
      ['M12 70L88 70 92 78 8 78Z', ember],
    ],
    map: [
      ['M6 24L34 12 34 78 6 90Z', cream],
      ['M34 12L66 24 66 90 34 78Z', p['cloth moss']],
      ['M66 24L94 12 94 78 66 90Z', cream],
      ['M20 70L34 52 50 60 64 40 80 44 78 50 66 48 52 68 36 60 24 76Z', ember],
    ],
  };
}

/** The pictures on a decision card's choices (8U Slice 6): a law's roll, a bed for the sick, a
 * bundle set apart, a hammer; and for Say nothing a loose curl of cream thread. */
function choices(p) {
  const [cream, wood, ember] = [p['cloth cream'], p['cloth wood'], p['cloth ember']];
  const line = (y) => [`M34 ${y}L68 ${y} 68 ${y + 5} 34 ${y + 5}Z`, wood];
  return {
    law: [
      ['M24 12L78 12 78 82 24 82Z', cream],
      ['M16 8L84 8 84 20 16 20Z', wood],
      ['M16 78L84 78 84 90 16 90Z', wood],
      ...[30, 42, 54].map(line),
      ['M48 62L62 62 62 74 48 74Z', ember],
    ],
    bed: [
      ['M6 30L14 30 14 84 6 84Z', wood],
      ['M86 18L94 18 94 84 86 84Z', wood],
      ['M10 56L90 56 90 72 10 72Z', wood],
      ['M14 40L70 40 70 60 14 60Z', p['cloth red']],
      ['M66 36L87 36 87 54 66 54Z', cream],
    ],
    ask: [
      ['M20 40C8 60 10 88 30 92L70 92C90 88 92 60 80 40Z', p['cloth weld']],
      ['M36 34C30 22 28 14 34 8L50 18 66 8C72 14 70 22 64 34Z', p['cloth weld']],
      ['M26 32L74 32 74 42 26 42Z', ember],
    ],
    build: [
      ['M44 40L56 40 56 94 44 94Z', wood],
      ['M18 12L74 12C86 14 90 24 90 34L74 32 74 42 18 42Z', p['floor light']],
    ],
    none: [
      [
        'M6 52C24 58 44 52 54 40C60 30 52 20 42 24C30 30 32 52 48 62C62 70 78 66 94 58L96 66C78 78 58 80 42 70C22 58 20 26 38 16C56 8 72 24 64 42C54 60 28 68 4 62Z',
        cream,
      ],
    ],
  };
}

/** The knot: a red bead ringed in cream, soft at its edge. */
function knot(bead, ring) {
  const s = canvas(24, 24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const d = Math.hypot(x - 11.5, y - 11.5);
      if (d < 12) s.put(x, y, d < 7.5 ? bead : ring, d > 11 ? 255 * (12 - d) : 255);
    }
  return s.image;
}

/** The cord a lever's knob slides along (8U Slice 4): laid threads with a frayed dark edge, one
 * repeat of it. */
function cord(dye, hem) {
  const s = canvas(48, 20);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 48; x++) {
      const edge = Math.min(y, 19 - y);
      if (edge < 2 && noise(57, x >> 2, y) < 0.3) continue;
      const lay = 0.82 + noise(58, (x + (y >> 1) * 13) >> 4, y >> 1) * 0.36;
      s.put(x, y, edge < 2 ? hem : dye.map((v) => Math.min(255, Math.round(v * lay))));
    }
  return s.image;
}

/** The knob: an ember bead wound with slanting thread, ringed in cream. */
function knob(bead, ring, hem) {
  const size = 60;
  const s = canvas(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - 29.5, y - 29.5);
      if (d > 30) continue;
      const wound = 0.84 + noise(59, (x + y) >> 2, Math.abs(y - 29.5) < 9 ? 1 : 0) * 0.3;
      const c =
        d > 28 ? hem : d > 24.5 ? ring : bead.map((v) => Math.min(255, Math.round(v * wound)));
      s.put(x, y, c, d > 29 ? 255 * (30 - d) : 255);
    }
  return s.image;
}

/** A picture on its side: the woven band down a wide screen's page. */
function turned(image) {
  const s = canvas(image.height, image.width);
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      const at = (y * image.width + x) * 4;
      s.put(y, x, [...image.data.subarray(at, at + 3)]);
    }
  return s.image;
}

export function drawUi(p = readPalette()) {
  const woven = band([p['cloth indigo'], p['cloth ember'], p['cloth weld'], p['cloth cream']]);
  return {
    'ui.weave': weave(),
    'ui.stitch': stitches(p['cloth seam'], p['cloth night']),
    'ui.stitch.on': stitches(p['cloth seam lit'], p['cloth night']),
    'ui.band': woven,
    'ui.band-side': turned(woven),
    'ui.knot': knot(p['cloth red'], p['cloth cream']),
    'ui.cord': cord(p['cloth thread'], p['cloth night']),
    'ui.knob': knob(p['cloth ember'], p['cloth cream'], p['cloth night']),
    'ui.boards': drawBoards(p),
    ...Object.fromEntries(
      Object.entries(GOODS).map(([k, cut]) => [
        `ui.good-${k}`,
        sewn(
          cut.map(([d, dye]) => [d, p[dye]]),
          p['cloth night'],
          72,
        ),
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(roundels(p)).map(([k, cut]) => [`ui.${k}`, sewn(cut, p['cloth night'])]),
    ),
    ...Object.fromEntries(
      Object.entries(choices(p)).map(([k, cut]) => [
        `ui.choice-${k}`,
        sewn(cut, p['cloth night'], 80),
      ]),
    ),
  };
}

if (isMain(import.meta.url)) {
  const frames = drawUi();
  let bytes = 0;
  for (const dir of ['art/src/ui', 'public/art/ui']) {
    mkdirSync(path.join(root, dir), { recursive: true });
    bytes = 0;
    for (const [name, image] of Object.entries(frames)) {
      const png = encodePng(image);
      bytes += png.length;
      writeFileSync(path.join(root, dir, `${name.slice(3)}.png`), png);
    }
  }
  const kb = (bytes / 1024).toFixed(1);
  console.log(
    `ui: ${Object.keys(frames).length} pieces, ${kb} KB, in art/src/ui and public/art/ui`,
  );
}
