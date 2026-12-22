// Draws the Firelit cloth pieces (docs/UI_STYLE.md, V-397): the weave, a clear sheet of light and
// dark threads laid over any dye, so one image makes every cloth; the stitches that sew a patch
// down, plain and lit; the woven band along a page's edge; and the knot on a bar's thread. Each is
// its own small PNG because CSS tiles them or cuts them into nine for borders. art/src/ui/ is the
// source and public/art/ui/ the copy the page loads. Drawn at 2 art px to 1 CSS px, baked here so
// a phone never weaves cloth while playing. Deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, root } from './lib.mjs';
import { createImage, encodePng } from './png.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { noise } from './draw-nature.mjs';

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

export function drawUi(p = readPalette()) {
  return {
    'ui.weave': weave(),
    'ui.stitch': stitches(p['cloth seam'], p['cloth night']),
    'ui.stitch.on': stitches(p['cloth seam lit'], p['cloth night']),
    'ui.band': band([p['cloth indigo'], p['cloth ember'], p['cloth weld'], p['cloth cream']]),
    'ui.knot': knot(p['cloth red'], p['cloth cream']),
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
