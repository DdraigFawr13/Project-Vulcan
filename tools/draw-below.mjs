// Draws the stand-ins for what comes up from below (P8 Slice 7, V-434; docs/ART.md): into
// art/src/sprites-wild/ `animal.<giant-spider|twrch|afanc|dead>.<e|w>.<0|1>` (side view facing east,
// `w` its mirror, two walk frames), and into art/src/tiles-world/ `tile.cave-wall.1` (laid stone).
// `dead` is one of the restless dead (part 2). Colours only from art/palette.gpl, 1 px ink outline on the beasts, no randomness.
// Usage: node tools/draw-below.mjs, then node tools/pack-sheet.mjs sprites-wild tiles-world
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { mirror } from './draw-flock.mjs';
import { surface } from './draw-items-surface.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { isMain, root } from './lib.mjs';
import { encodePng } from './png.mjs';

/** Eight bent legs, a round back and a small head with pale eyes. */
function spider(s, f, p) {
  const knees = [5, 10, 19, 24];
  knees.forEach((x, i) => {
    const step = (i + f) % 2 ? 1 : -1;
    s.line(14 + (i - 1.5) * 2, 18, x, 11 + (i % 2), p['rock dark']);
    s.line(x, 11 + (i % 2), x + (i < 2 ? -3 : 3) + step, 28, p['rock dark']);
  });
  s.ell(11, 17, 7, 5.5, p['rock dark'], p.rock, p.darkness);
  s.ell(20, 19, 4, 3.4, p['rock dark'], p.rock, p.darkness);
  s.put(10, 14, p.bone);
  s.put(9, 16, p.bone);
  s.put(11, 16, p.bone);
  s.put(22, 18, p['sand light']);
  s.put(23, 19, p['sand light']);
  s.line(24, 21, 25, 23, p.bone);
}

/** A boar that fills its tile: high bristled shoulders and long tusks. */
function boar(s, f, p) {
  const swing = f ? -2 : 2;
  for (const [x, dx, c] of [
    [18, -swing, p.darkness],
    [10, swing, p.darkness],
    [21, swing, p['rock dark']],
    [6, -swing, p['rock dark']],
  ])
    s.rect(x + dx, 21, 3, 9, c);
  s.ell(12, 16, 11, 8, p['rock dark'], p.rock, p.darkness);
  s.ell(20, 14, 7, 8, p['rock dark'], p.rock, p.darkness);
  for (let x = 6; x <= 24; x += 2)
    s.line(x, 9 - (x > 13 ? 3 : 0), x - 1, 6 - (x > 13 ? 3 : 0), p['rock edge']);
  s.ell(26, 19, 4, 4, p['rock dark'], p.rock, p.darkness);
  s.rect(28, 20, 3, 3, p.rock);
  s.put(26, 17, p['sand light']);
  s.line(27, 24, 30, 20, p.bone);
  s.line(26, 24, 29, 18, p.bone);
}

/** A long low water beast: a beaver's back, a flat tail and a wide mouth. */
function afanc(s, f, p) {
  s.ell(4, 22 + f, 4, 2, p['needle dark'], p.needle, p.darkness);
  for (const [x, dx] of [
    [8, f ? -1 : 1],
    [19, f ? 1 : -1],
  ])
    s.rect(x + dx, 24, 4, 5, p['needle dark']);
  s.ell(14, 20, 10, 6, p.needle, p['needle light'], p['needle dark']);
  s.ell(24, 17, 5, 4.4, p.needle, p['needle light'], p['needle dark']);
  s.line(23, 20, 29, 20, p.ink);
  for (const x of [24, 26, 28]) s.put(x, 21, p.bone);
  s.put(26, 15, p['sand light']);
  for (let x = 8; x <= 18; x += 3) s.put(x, 14, p['needle dark']);
}

/** One of the dead in a grave shroud: bowed head, arms held out before them, trailing hem. */
function dead(s, f, p) {
  const [cloth, light, dark] = [p['limestone dark'], p.bone, p['rock light']];
  s.rect(12, 14, 8, 12, cloth);
  s.rect(12, 14, 2, 12, dark);
  s.rect(18, 15, 1, 10, light);
  for (const [x, dx] of [
    [12, f ? -1 : 0],
    [17, f ? 1 : 0],
  ])
    s.rect(x + dx, 25, 3, 5, cloth);
  s.line(11, 25, 9 - f, 29, dark);
  s.line(12, 24, 10 - f, 29, cloth);
  s.ell(18, 9, 4, 4.4, cloth, light, dark);
  s.rect(19, 9, 3, 3, p.darkness);
  s.put(20, 10, p['sand light']);
  for (const y of [15, 16]) s.line(17, y, 25, y + f, y === 15 ? light : cloth);
  s.rect(25, 15 + f, 2, 2, p.bone);
  for (const y of [18, 21, 24]) s.line(12, y, 19, y - 1, dark);
}

/** Uneven courses of pale stone, tight to every edge. */
function wall(p) {
  const s = surface();
  s.rect(0, 0, 32, 32, p['rock dark']);
  const courses = [
    [0, [0, 11, 21]],
    [8, [5, 16, 26]],
    [16, [0, 9, 20]],
    [24, [4, 14, 25]],
  ];
  for (const [y, xs] of courses)
    xs.forEach((x, i) => {
      const w = (xs[i + 1] ?? xs[0] + 32) - x - 1;
      for (let k = 0; k < w; k += 1)
        for (let j = 0; j < 7; j += 1)
          s.put(
            (x + k) % 32,
            y + j,
            j === 0 ? p['limestone dark'] : j === 6 ? p.rock : p['rock light'],
          );
    });
  return s.image;
}

export function belowSprites(p = readPalette()) {
  const frames = {};
  for (const [id, draw] of Object.entries({ 'giant-spider': spider, twrch: boar, afanc, dead }))
    for (const f of [0, 1]) {
      const s = surface();
      draw(s, f, p);
      s.outline(p.ink);
      frames[`animal.${id}.e.${f}`] = s.image;
      frames[`animal.${id}.w.${f}`] = mirror(s.image);
    }
  return frames;
}

if (isMain(import.meta.url)) {
  const p = readPalette();
  const sheets = {
    'sprites-wild': belowSprites(p),
    'tiles-world': { 'tile.cave-wall.1': wall(p) },
  };
  for (const [sheet, frames] of Object.entries(sheets)) {
    const out = path.join(root, 'art/src', sheet);
    mkdirSync(out, { recursive: true });
    for (const [name, img] of Object.entries(frames))
      writeFileSync(path.join(out, `${name}.png`), encodePng(img));
    console.log(`below: drew ${Object.keys(frames).length} frames into ${out}`);
  }
}
