// Draws the 6F Slice 8 part 2 works (docs/ART.md row 6F S8, V-306): stand-ins for what colonists
// make of the land and water. Into art/src/buildings the built parts: the flood bank
// `build.bank-earth[.<mask>]`, a grassed earth mound joined to the banks beside it; the drystone
// terrace `build.terrace[.<mask>]`, a stone retaining course along the tile's lower edge (the
// field shows above it), joined east and west; levelled ground `build.level`; the stone bridge span
// `build.bridge-stone`; a turned river's dam `build.dam[.<mask>]`, a stone-faced mound; its sluice
// `build.sluice`. Into art/src/tiles-world the overlays the worker lists: a ditch
// `ditch.<dug|silted|choked>.<mask>` (a channel joined to ditches and water beside it), a broken
// flood bank `bank.broken` (the mound with a gap the water ran through) and an adit's mouth
// `adit.mouth.<n|e|s|w>` (timbered, opening to that side). Masks: sides 1 n, 2 e, 4 s, 8 w.
// Colours only from art/palette.gpl, no randomness: the same output every run.
// Usage: node tools/draw-waterworks.mjs, then node tools/pack-sheet.mjs buildings tiles-world
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readPalette, noise } from './draw-tiles-base.mjs';
import { isMain, root } from './lib.mjs';
import { createImage, encodePng } from './png.mjs';

const S = 32;
const MID = 15.5;

function put(image, x, y, colour, alpha = 255) {
  if (x < 0 || y < 0 || x >= S || y >= S) return;
  image.data.set([...colour, alpha], (y * S + x) * 4);
}

/** Distance in px from (x, y) to the band a mask draws: a centre blob of radius `r` and an arm
 * of half-width `r` to each side in the mask. */
function band(mask, x, y, r) {
  const [dx, dy] = [x - MID, y - MID];
  let d = Math.hypot(dx, dy) - r;
  if (mask & 1 && y <= MID) d = Math.min(d, Math.abs(dx) - r);
  if (mask & 4 && y >= MID) d = Math.min(d, Math.abs(dx) - r);
  if (mask & 2 && x >= MID) d = Math.min(d, Math.abs(dy) - r);
  if (mask & 8 && x <= MID) d = Math.min(d, Math.abs(dy) - r);
  return d;
}

// A flood bank: a mound 22 px wide, grass on its crown, earth on its flanks, lit from the top left.
function bank(p, mask, broken = false) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = band(mask, x, y, 11);
      if (d > 0) continue;
      // The gap of a broken bank: a 10 px cut across the middle with water in it.
      if (broken && Math.abs(x - MID) < 5) {
        const v = noise(201, x >> 1, y);
        put(image, x, y, v < 0.6 ? p['shallow water'] : p['shallow water light'], 220);
        continue;
      }
      const v = noise(200, x >> 1, y >> 1);
      const rim = d > -2;
      const crown = d < -8;
      const lit = x - MID + (y - MID) < 0;
      const colour = rim
        ? p['dirt dark']
        : crown
          ? v < 0.35
            ? p['grass dark']
            : v > 0.8
              ? p['grass light']
              : p['grass']
          : lit
            ? p['dirt light']
            : p['dirt'];
      put(image, x, y, colour);
    }
  return image;
}

// A turned river's dam: like a bank but faced with dressed stone, a darker course at each rim.
function dam(p, mask) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = band(mask, x, y, 12);
      if (d > 0) continue;
      const joint = y % 6 === 0 || (x + (Math.floor(y / 6) % 2) * 4) % 8 === 0;
      const v = noise(210, x >> 1, y >> 1);
      const colour =
        d > -2
          ? p['rock dark']
          : d < -8
            ? v < 0.5
              ? p['grass dark']
              : p['grass']
            : joint
              ? p['gravel dark']
              : v > 0.7
                ? p['gravel light']
                : p['gravel'];
      put(image, x, y, colour);
    }
  return image;
}

// A drystone terrace: a retaining course of stones 8 px deep on the tile's lower edge, running to
// the east and west edges where another terrace joins; the field's rows show above it.
function terrace(p, mask) {
  const image = createImage(S, S);
  const [x0, x1] = [mask & 8 ? 0 : 3, mask & 2 ? S : S - 3];
  for (let y = 24; y < S; y++)
    for (let x = x0; x < x1; x++) {
      const v = noise(220, x >> 1, y >> 1);
      // Stones 6 by 4 px in two courses, offset; dark joints, light top edges.
      const row = Math.floor((y - 24) / 4);
      const sx = (x + row * 3) % 6;
      const sy = (y - 24) % 4;
      const joint = sx === 0 || sy === 3;
      const colour = joint
        ? p['rock dark']
        : sy === 0
          ? p['rock light']
          : v < 0.3
            ? p['rock edge']
            : p['rock'];
      put(image, x, y, colour);
    }
  return image;
}

// Levelled ground: packed earth, raked flat in long straight lines.
function level(p) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = noise(230, x >> 2, y);
      put(image, x, y, y % 5 === 2 ? p['dirt'] : v > 0.7 ? p['sand dark'] : p['dirt light']);
    }
  return image;
}

// A stone bridge span: big flags across the deck, a low parapet of dressed stone on the north and
// south edges with a shadow under each.
function bridge(p) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = noise(240, x >> 1, y >> 1);
      if (y < 4 || y > 27) {
        const top = y === 0 || y === 28;
        put(image, x, y, top ? p['rock light'] : x % 8 === 0 ? p['rock dark'] : p['rock']);
        continue;
      }
      if (y === 4 || y === 27) {
        put(image, x, y, p['ink']);
        continue;
      }
      const joint = (x + (Math.floor((y - 5) / 8) % 2) * 5) % 10 === 0 || (y - 5) % 8 === 7;
      put(image, x, y, joint ? p['gravel dark'] : v > 0.75 ? p['gravel light'] : p['gravel']);
    }
  return image;
}

// Rectangles drawn in order, later over earlier: [x0, y0, x1, y1, colour] (inclusive).
function rects(p, image, list, at = (x, y) => [x, y]) {
  for (const [x0, y0, x1, y1, colour] of list)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const c = typeof colour === 'function' ? colour(x, y) : colour;
        const [tx, ty] = at(x, y);
        put(image, tx, ty, p[c]);
      }
  return image;
}

// A sluice: two oak posts and a lintel over a plank gate, water at its foot.
function sluice(p) {
  const water = (x, y) => (noise(250, x >> 1, y) < 0.6 ? 'shallow water' : 'shallow water light');
  const plank = (x) => (x % 5 === 0 ? 'ui oak dark' : 'ui oak light');
  const post = (x) => (x === 3 || x === 28 ? 'ink' : 'trunk');
  return rects(p, createImage(S, S), [
    [0, 0, S - 1, S - 1, water],
    [6, 8, 25, 22, plank],
    [3, 0, 6, S - 1, post],
    [25, 0, 28, S - 1, post],
    [3, 4, 28, 4, 'ui oak light'],
    [3, 5, 28, 7, 'ui oak dark'],
  ]);
}

// A ditch: a channel 10 px wide along its arms, dark cut banks either side, and inside it clear
// water (dug), brown water with mud bars (silted) or reeds standing in a trickle (choked).
function ditch(p, state, mask) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = band(mask, x, y, 6);
      if (d > 0) continue;
      if (d > -2) {
        put(image, x, y, d > -1 ? p['dirt dark'] : p['dirt']);
        continue;
      }
      const v = noise(260 + (state === 'dug' ? 0 : 7), x >> 1, y >> 1);
      if (state === 'dug')
        put(image, x, y, v > 0.75 ? p['shallow water light'] : p['shallow water']);
      else if (state === 'silted')
        put(image, x, y, v < 0.4 ? p['dirt light'] : v < 0.6 ? p['dirt'] : p['shallow water']);
      else {
        const reed = (x * 7 + y * 3) % 5 === 0 || v > 0.7;
        put(image, x, y, reed ? (v > 0.5 ? p['marsh light'] : p['marsh']) : p['marsh dark']);
      }
    }
  return image;
}

// An adit's mouth: a dark opening 16 px wide into the rock, framed by two timber posts and a
// lintel, opening to the side given (the open ground). Drawn opening south, then turned.
const turnTo = {
  s: (x, y) => [x, y],
  n: (x, y) => [S - 1 - x, S - 1 - y],
  e: (x, y) => [S - 1 - y, x],
  w: (x, y) => [y, S - 1 - x],
};
function adit(p, side) {
  const post = (x) => (x === 5 || x === 26 ? 'ui oak dark' : 'trunk');
  return rects(
    p,
    createImage(S, S),
    [
      [8, 10, 23, 26, 'ink'],
      [8, 27, 23, 27, 'darkness'],
      [5, 8, 7, 31, post],
      [24, 8, 26, 31, post],
      [4, 6, 27, 6, 'ui oak light'],
      [4, 7, 27, 9, 'ui oak dark'],
      [8, 28, 23, 31, (x, y) => ((x + y) % 3 ? 'gravel dark' : 'gravel')],
    ],
    turnTo[side],
  );
}

export function drawWaterworks(p = readPalette()) {
  const buildings = {
    'build.bank-earth': bank(p, 0),
    'build.terrace': terrace(p, 0),
    'build.dam': dam(p, 0),
    'build.level': level(p),
    'build.bridge-stone': bridge(p),
    'build.sluice': sluice(p),
  };
  const world = { 'bank.broken': bank(p, 10, true) };
  for (let mask = 0; mask < 16; mask++) {
    buildings[`build.bank-earth.${mask}`] = bank(p, mask);
    buildings[`build.terrace.${mask}`] = terrace(p, mask);
    buildings[`build.dam.${mask}`] = dam(p, mask);
    for (const state of ['dug', 'silted', 'choked'])
      world[`ditch.${state}.${mask}`] = ditch(p, state, mask);
  }
  for (const side of ['n', 'e', 's', 'w']) world[`adit.mouth.${side}`] = adit(p, side);
  return { buildings, 'tiles-world': world };
}

if (isMain(import.meta.url)) {
  for (const [sheet, frames] of Object.entries(drawWaterworks())) {
    const out = path.join(root, 'art/src', sheet);
    mkdirSync(out, { recursive: true });
    for (const [name, image] of Object.entries(frames))
      writeFileSync(path.join(out, `${name}.png`), encodePng(image));
    console.log(`${sheet}: drew ${Object.keys(frames).length} works frames into ${out}`);
  }
}
