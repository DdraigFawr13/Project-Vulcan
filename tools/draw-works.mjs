// Draws the 12 great-work centrepieces (6U Slice 8, V-290 q7; docs/ART.md) into art/src/buildings/:
// `work.<kind>` for each kind in src/content/data/works.json. Stand-ins, one 32 x 32 frame each,
// drawn at 2x over the middle of a 10 x 8 tile site, so each is one bold landmark. Colours only
// from art/palette.gpl, a 1 px ink outline, top-down at the walls' three-quarter angle.
// Usage: node tools/draw-works.mjs, then node tools/pack-sheet.mjs buildings
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, root } from './lib.mjs';
import { encodePng } from './png.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { canvas, outline } from './draw-furniture.mjs';

/** Rows of planks or courses: `n` bands of height `h` from y0, with a dark seam under each. */
function bands(c, x, y0, w, h, n, fill, seam) {
  for (let i = 0; i < n; i++) {
    c.rect(x, y0 + i * h, w, h, fill);
    c.rect(x, y0 + i * h + h - 1, w, 1, seam);
  }
}

/** A thatched or tiled gable roof: stacked rows narrowing to a ridge. */
function roof(c, cx, y0, halfW, rows, cols) {
  for (let i = 0; i < rows; i++) {
    const hw = Math.max(2, halfW - Math.floor((i * halfW) / (rows + 1)));
    c.rect(cx - hw, y0 + i * 2, hw * 2, 2, cols[i % cols.length]);
  }
}

function weir(p) {
  const c = canvas();
  c.rect(0, 0, 32, 32, p['deep water']);
  for (let y = 3; y < 30; y += 5) c.rect(2, y, 6, 1, p['deep water light']);
  // Three stepped timber tiers, each lower than the last, white water spilling between.
  for (let i = 0; i < 3; i++) {
    const x = 5 + i * 8;
    const top = 4 + i * 3;
    c.rect(x, top, 6, 24 - i * 3, p['ui oak']);
    c.rect(x, top, 6, 2, p['ui oak light']);
    c.rect(x + 5, top, 1, 24 - i * 3, p['ui oak dark']);
    for (let y = top + 4; y < 26; y += 5) c.rect(x, y, 6, 1, p['ui oak dark']);
    c.rect(x + 6, top + 2, 2, 22 - i * 3, p['snow light']);
    c.rect(x + 6, top + 6, 2, 2, p.snow);
  }
  c.rect(3, 28, 28, 2, p.snow);
  c.rect(5, 26, 22, 2, p['snow light']);
  return c;
}

function fulling(p) {
  const c = canvas();
  c.rect(2, 10, 18, 20, p['limestone dark']);
  c.rect(2, 10, 18, 3, p['limestone']);
  bands(c, 2, 14, 18, 4, 4, p['limestone'], p['limestone joint']);
  roof(c, 11, 2, 11, 5, [p['needle dark'], p.needle]);
  c.rect(8, 22, 5, 8, p['ui oak dark']);
  c.rect(8, 22, 5, 1, p['ui oak']);
  c.disc(25, 19, 7, p['ui oak dark']);
  c.disc(25, 19, 5.5, p['deep water']);
  c.disc(25, 19, 1.5, p['ui oak light']);
  for (const [dx, dy] of [
    [0, -7],
    [0, 6],
    [-7, 0],
    [6, 0],
  ])
    c.rect(25 + dx - 1, 19 + dy - 1, 3, 3, p['ui oak light']);
  c.rect(23, 27, 8, 3, p['shallow water light']);
  return c;
}

function barn(p) {
  const c = canvas();
  c.rect(1, 12, 30, 18, p['ui oak dark']);
  for (let x = 1; x < 31; x += 3) c.rect(x, 14, 1, 16, p['ui oak']);
  roof(c, 16, 1, 15, 7, [p.straw, p['straw light'], p['straw dark']]);
  c.rect(1, 13, 30, 1, p['straw dark']);
  c.rect(9, 17, 14, 13, p['ui oak']);
  c.rect(9, 17, 14, 1, p['ui oak light']);
  c.rect(15, 17, 2, 13, p['ui oak dark']);
  c.rect(9, 22, 14, 1, p['ui oak dark']);
  c.rect(9, 27, 14, 1, p['ui oak dark']);
  c.rect(14, 12, 4, 3, p.ink);
  return c;
}

function bridge(p) {
  const c = canvas();
  c.rect(0, 0, 32, 32, p['deep water']);
  for (let x = 2; x < 30; x += 7) c.rect(x, 4, 4, 1, p['deep water light']);
  for (let x = 4; x < 30; x += 7) c.rect(x, 27, 4, 1, p['shallow water']);
  c.rect(0, 9, 32, 14, p['rock edge']);
  c.rect(0, 9, 32, 3, p['gravel light']);
  c.rect(0, 20, 32, 3, p['rock light']);
  for (const x0 of [4, 18]) {
    c.disc(x0 + 5, 23, 5.5, p['rock']);
    c.disc(x0 + 5, 23, 4, p['deep water']);
    c.rect(x0, 23, 11, 5, p['deep water']);
  }
  c.rect(0, 9, 32, 1, p['gravel light']);
  for (let x = 1; x < 32; x += 4) c.rect(x, 10, 1, 2, p['rock dark']);
  c.rect(0, 15, 32, 3, p['gravel']);
  c.rect(0, 15, 32, 1, p['gravel light']);
  return c;
}

function stone(p) {
  const c = canvas();
  c.disc(16, 28, 9, p['grass dark']);
  c.disc(16, 27, 8, p.grass);
  c.rect(11, 6, 11, 22, p['rock']);
  c.rect(12, 3, 9, 4, p['rock']);
  c.rect(14, 1, 5, 3, p['rock']);
  c.rect(11, 6, 3, 22, p['rock light']);
  c.rect(12, 3, 3, 3, p['rock light']);
  c.rect(19, 6, 3, 22, p['rock dark']);
  c.rect(15, 8, 1, 6, p['rock dark']);
  c.rect(16, 16, 3, 1, p['rock dark']);
  for (const [x, y] of [
    [12, 20],
    [13, 21],
    [19, 12],
    [20, 13],
    [15, 4],
    [12, 9],
  ])
    c.rect(x, y, 2, 2, p.lichen);
  c.rect(10, 27, 13, 2, p['rock dark']);
  return c;
}

function forge(p) {
  const c = canvas();
  c.rect(3, 12, 24, 18, p.rock);
  bands(c, 3, 12, 24, 4, 4, p.rock, p['rock dark']);
  c.rect(3, 12, 24, 2, p['rock light']);
  c.rect(0, 9, 30, 4, p['slate dark']);
  c.rect(0, 9, 30, 1, p.slate);
  c.rect(20, 0, 7, 12, p['rock light']);
  c.rect(20, 0, 2, 12, p['rock edge']);
  c.rect(25, 0, 2, 12, p['rock dark']);
  c.rect(21, 0, 5, 1, p['darkness']);
  c.rect(6, 19, 11, 11, p['rock dark']);
  c.rect(7, 22, 9, 8, p['ui ember']);
  c.rect(9, 24, 5, 6, p['ui ember light']);
  c.rect(11, 26, 2, 4, p['aura air']);
  c.rect(19, 24, 6, 3, p['ui iron dark']);
  c.rect(20, 23, 4, 1, p['gravel']);
  c.rect(28, 20, 3, 8, p['ui ember']);
  return c;
}

function salting(p) {
  const c = canvas();
  c.rect(2, 11, 28, 14, p['limestone']);
  bands(c, 2, 14, 28, 4, 3, p['limestone light'], p['limestone dark']);
  roof(c, 16, 3, 15, 4, [p['needle dark'], p.needle]);
  c.rect(2, 11, 28, 1, p['limestone dark']);
  c.rect(13, 16, 6, 9, p['ui oak dark']);
  for (const x of [3, 21, 26]) {
    c.rect(x, 22, 5, 8, p['ui oak']);
    c.rect(x, 22, 5, 1, p['snow light']);
    c.rect(x, 25, 5, 1, p['ui iron dark']);
    c.rect(x, 28, 5, 1, p['ui iron dark']);
    c.rect(x, 22, 1, 8, p['ui oak light']);
  }
  c.rect(14, 26, 4, 4, p['snow shade']);
  c.rect(15, 25, 2, 2, p.snow);
  return c;
}

function lodge(p) {
  const c = canvas();
  c.rect(2, 12, 28, 18, p['ui oak dark']);
  for (let y = 14; y < 30; y += 3) c.rect(2, y, 28, 2, p['ui oak']);
  for (let y = 13; y < 30; y += 3) c.rect(2, y, 28, 1, p['ui oak light']);
  roof(c, 16, 3, 15, 5, [p['trunk'], p['leaf litter dark']]);
  c.rect(12, 18, 8, 12, p['darkness']);
  c.rect(12, 18, 8, 1, p['ui oak light']);
  c.rect(11, 18, 1, 12, p['ui oak light']);
  c.rect(20, 18, 1, 12, p['ui oak light']);
  for (const m of [-1, 1]) {
    const x = m < 0 ? 15 : 16;
    for (let i = 0; i < 6; i++) c.rect(x + m * i, 17 - i, 1, 1, p.bone);
    for (let i = 0; i < 3; i++) c.rect(x + m * (3 + i), 14 - i, 1, 1, p.bone);
    c.rect(x + m * 5, 11, 1, 3, p.bone);
    c.rect(x + m * 2, 14, 1, 2, p.bone);
  }
  c.rect(14, 16, 4, 3, p['limestone']);
  return c;
}

function wellhouse(p) {
  const c = canvas();
  c.disc(16, 24, 9, p['rock dark']);
  c.disc(16, 23, 9, p.rock);
  c.disc(16, 23, 6, p['rock dark']);
  c.disc(16, 23, 5, p['deep water']);
  c.rect(13, 21, 3, 1, p['shallow water light']);
  for (const x of [6, 24]) {
    c.rect(x, 10, 3, 16, p['limestone']);
    c.rect(x, 10, 1, 16, p['limestone light']);
    c.rect(x + 2, 10, 1, 16, p['limestone dark']);
  }
  c.rect(15, 14, 1, 8, p['straw dark']);
  roof(c, 16, 1, 15, 5, [p['slate'], p['slate dark']]);
  c.rect(1, 10, 30, 1, p['slate dark']);
  c.rect(7, 11, 18, 2, p['ui oak']);
  c.rect(6, 28, 20, 2, p['rock light']);
  return c;
}

function granary(p) {
  const c = canvas();
  for (const x of [5, 14, 23]) {
    c.rect(x, 24, 4, 3, p['rock light']);
    c.rect(x, 22, 4, 2, p['ui oak dark']);
    c.rect(x, 27, 4, 3, p['rock']);
    c.rect(x - 1, 26, 6, 1, p['rock edge']);
  }
  c.rect(2, 12, 28, 11, p['ui oak']);
  for (let x = 2; x < 30; x += 3) c.rect(x, 13, 1, 9, p['ui oak light']);
  c.rect(2, 21, 28, 2, p['ui oak dark']);
  roof(c, 16, 1, 15, 6, [p.straw, p['straw light'], p['straw dark']]);
  c.rect(13, 14, 6, 7, p['ui oak dark']);
  c.rect(14, 15, 4, 5, p['darkness']);
  c.rect(10, 29, 12, 1, p['ui oak dark']);
  c.rect(11, 25, 10, 3, p['ui oak']);
  return c;
}

function wall(p) {
  const c = canvas();
  c.rect(0, 8, 32, 20, p['rock']);
  bands(c, 0, 12, 32, 4, 4, p['rock'], p['rock dark']);
  for (let x = 0; x < 32; x += 3) c.rect(x, 12 + (x % 2) * 4, 1, 4, p['rock dark']);
  for (let x = 0; x < 32; x += 8) c.rect(x, 3, 5, 6, p['rock light']);
  for (let x = 0; x < 32; x += 8) c.rect(x, 3, 5, 1, p['rock edge']);
  c.rect(0, 8, 32, 2, p['rock light']);
  c.rect(10, 0, 12, 28, p['rock light']);
  c.rect(10, 0, 12, 3, p['rock edge']);
  for (const x of [10, 14, 18]) c.rect(x, 0, 2, 3, p['rock dark']);
  c.rect(12, 14, 8, 14, p['ui oak dark']);
  c.rect(13, 16, 6, 12, p['ui oak']);
  c.rect(16, 16, 1, 12, p['ui iron dark']);
  return c;
}

function barrow(p) {
  const c = canvas();
  c.disc(16, 20, 15, p['grass dark']);
  c.disc(16, 18, 14, p.grass);
  c.disc(14, 14, 8, p['grass light']);
  c.disc(13, 12, 3, p['grass tip']);
  for (const [x, y] of [
    [6, 20],
    [24, 12],
    [22, 24],
    [8, 10],
  ])
    c.rect(x, y, 2, 1, p['fleck green']);
  c.rect(9, 22, 14, 3, p['rock light']);
  c.rect(10, 18, 3, 6, p['rock']);
  c.rect(19, 18, 3, 6, p['rock']);
  c.rect(9, 16, 14, 3, p['rock edge']);
  c.rect(13, 19, 6, 6, p['darkness']);
  c.rect(8, 25, 16, 2, p['dirt dark']);
  return c;
}

const DRAWN = {
  weir,
  fulling,
  barn,
  bridge,
  stone,
  forge,
  salting,
  lodge,
  wellhouse,
  granary,
  wall,
  barrow,
};

/** The 12 frames, keyed `work.<kind>`. */
export function workBuildings(p = readPalette()) {
  const out = {};
  for (const [kind, draw] of Object.entries(DRAWN))
    out[`work.${kind}`] = outline(draw(p).img, p.ink);
  return out;
}

if (isMain(import.meta.url)) {
  const out = path.join(root, 'art/src/buildings');
  mkdirSync(out, { recursive: true });
  for (const [name, img] of Object.entries(workBuildings()))
    writeFileSync(path.join(out, `${name}.png`), encodePng(img));
  console.log(`works: drew ${Object.keys(DRAWN).length} great-work frames`);
}
