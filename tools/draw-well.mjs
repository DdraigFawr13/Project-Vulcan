// Draws the P5.2 well (docs/ART.md) into art/src/buildings/: `furn.well`, one tile: a round stone
// ring round dark water, two posts, a crossbar with a rope and a small thatched roof. Colours only
// from art/palette.gpl, a 1 px ink outline, top-down at the walls' three-quarter angle.
// 6D Slice 5 (V-255) stand-ins, until Slice 8's art pass: `furn.lamp-post` (an oak post with an
// iron bracket and a lantern's ember glow) and `furn.cesspit` (a stone-lined pit, boarded over).
// Usage: node tools/draw-well.mjs, then node tools/pack-sheet.mjs buildings
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, root } from './lib.mjs';
import { encodePng } from './png.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { canvas, outline } from './draw-furniture.mjs';

export function wellBuildings(p = readPalette()) {
  const c = canvas();
  // The ring: stone courses round dark water.
  c.disc(16, 20, 11, p['rock dark']);
  c.disc(16, 19, 11, p.rock);
  c.disc(16, 19, 7.5, p['rock dark']);
  c.disc(16, 19, 6.5, p['deep water']);
  c.disc(15, 18, 4, p['shallow water']);
  c.rect(13, 16, 3, 1, p['shallow water light']);
  for (const [x, y] of [
    [7, 15],
    [10, 10],
    [22, 10],
    [25, 15],
    [6, 22],
    [26, 22],
    [12, 28],
    [20, 28],
  ])
    c.rect(x, y, 2, 1, p['rock light']);
  // Two posts, a crossbar with a rope, and a small thatched roof over them.
  c.rect(7, 8, 2, 14, p['ui oak']);
  c.rect(23, 8, 2, 14, p['ui oak']);
  c.rect(7, 8, 1, 14, p['ui oak light']);
  c.rect(23, 8, 1, 14, p['ui oak light']);
  c.rect(8, 11, 16, 2, p['ui oak light']);
  c.rect(15, 13, 1, 5, p['straw dark']);
  c.rect(14, 18, 3, 1, p['ui oak dark']);
  c.rect(4, 3, 24, 4, p.straw);
  c.rect(6, 1, 20, 3, p['straw light']);
  c.rect(8, 0, 16, 1, p['straw blade']);
  c.rect(4, 6, 24, 1, p['straw dark']);
  for (let x = 5; x < 28; x += 3) c.rect(x, 4, 1, 2, p['straw dark']);
  return { 'furn.well': outline(c.img, p.ink), ...painsBuildings(p) };
}

/** The lamp post and the cesspit (6D Slice 5 stand-ins). */
function painsBuildings(p) {
  const post = canvas();
  post.rect(14, 8, 4, 22, p['ui oak']);
  post.rect(14, 8, 1, 22, p['ui oak light']);
  post.rect(12, 28, 8, 2, p['ui oak dark']);
  post.rect(15, 6, 9, 2, p['ui iron dark']);
  post.rect(21, 8, 6, 8, p['ui iron dark']);
  post.rect(22, 9, 4, 6, p['ui ember']);
  post.rect(23, 10, 2, 3, p['ui ember light']);
  const pit = canvas();
  pit.disc(16, 17, 12, p['rock dark']);
  pit.disc(16, 16, 12, p.rock);
  pit.disc(16, 16, 8.5, p['dirt dark']);
  for (let y = 9; y < 24; y += 4) pit.rect(9, y, 14, 3, p['ui oak']);
  for (let y = 9; y < 24; y += 4) pit.rect(9, y + 2, 14, 1, p['ui oak dark']);
  // Part B: stepping stones (four flat stones, the water showing between) and a plank bridge.
  const stones = canvas();
  for (const [x, y] of [
    [8, 9],
    [23, 11],
    [10, 23],
    [24, 24],
  ]) {
    stones.disc(x, y + 1, 5.5, p['rock dark']);
    stones.disc(x, y, 5.5, p.rock);
    stones.disc(x - 1, y - 1, 2.5, p['gravel light']);
  }
  const bridge = canvas();
  for (let y = 2; y < 30; y += 4) {
    bridge.rect(3, y, 26, 3, p['ui oak']);
    bridge.rect(3, y + 3, 26, 1, p['ui oak dark']);
  }
  bridge.rect(2, 0, 3, 32, p['ui oak dark']);
  bridge.rect(27, 0, 3, 32, p['ui oak dark']);
  bridge.rect(3, 0, 1, 32, p['ui oak light']);
  // Part B2: the drain's stone mouth and the pound's hurdle pen.
  const drain = canvas();
  drain.rect(6, 4, 20, 24, p['rock dark']);
  drain.rect(7, 4, 18, 23, p.rock);
  drain.rect(11, 4, 10, 22, p['dirt dark']);
  drain.rect(13, 22, 6, 6, p['ui ink'] ?? p.ink);
  const pound = canvas();
  for (const x of [3, 28]) pound.rect(x, 4, 2, 24, p['ui oak dark']);
  for (const y of [4, 26]) pound.rect(3, y, 27, 2, p['ui oak dark']);
  for (let x = 6; x < 28; x += 4) pound.rect(x, 4, 1, 24, p['ui oak']);
  for (let y = 8; y < 26; y += 5) pound.rect(3, y, 27, 1, p['ui oak light']);
  return {
    'furn.drain': outline(drain.img, p.ink),
    'furn.pound': outline(pound.img, p.ink),
    'furn.lamp-post': outline(post.img, p.ink),
    'furn.cesspit': outline(pit.img, p.ink),
    'build.stepping-stones': outline(stones.img, p.ink),
    'build.bridge-wood': bridge.img,
  };
}

if (isMain(import.meta.url)) {
  const out = path.join(root, 'art/src/buildings');
  mkdirSync(out, { recursive: true });
  for (const [name, img] of Object.entries(wellBuildings()))
    writeFileSync(path.join(out, `${name}.png`), encodePng(img));
  console.log('well: drew furn.well, furn.lamp-post, furn.cesspit, stepping stones, bridge');
}
