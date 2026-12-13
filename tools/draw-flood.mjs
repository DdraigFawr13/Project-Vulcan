// Draws the 6F Slice 8 flood art (docs/ART.md row 6F S8, V-306 q2, q3) into art/src/tiles-world,
// script-drawn and translucent so what stands under the water still reads: see-through muddy
// water `flood.water.<1|2>`, a pale edge where it meets dry ground `flood.edge.<mask>` (sides 1 n,
// 2 e, 4 s, 8 w, 15 masks), darker silted ground `flood.silt.<1|2>`, and the flood line's dotted
// wrack `flood.line.<mask>` on the sides facing ground above it. Colours only from
// art/palette.gpl, no randomness: the same output every run.
// Usage: node tools/draw-flood.mjs, then node tools/pack-sheet.mjs tiles-world
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readPalette } from './draw-tiles-base.mjs';
import { noise } from './draw-nature.mjs';
import { isMain, root } from './lib.mjs';
import { createImage, encodePng } from './png.mjs';

const S = 32;
const SIDES = [1, 2, 4, 8];

function put(image, x, y, colour, alpha) {
  image.data.set([...colour, alpha], (y * S + x) * 4);
}

/** Distance in px from tile pixel (x, y) to side `bit`'s edge. */
const from = (bit, x, y) => (bit === 1 ? y : bit === 2 ? S - 1 - x : bit === 4 ? S - 1 - y : x);

// Brown-green flood water over the ground: the ground shows through; slow ripples in bands.
function water(p, variant) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = noise(150 + variant, x >> 2, y >> 1);
      const ripple = (y + (x >> 3) + variant * 5) % 9 === 0 && v > 0.35;
      if (ripple) put(image, x, y, p['shallow water light'], 190);
      else put(image, x, y, v < 0.7 ? p['shallow water'] : p['dirt light'], 150);
    }
  return image;
}

// Foam and mud along the sides that meet dry ground: 2 px deep, broken by a hash.
function edge(p, mask) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.min(...SIDES.filter((b) => mask & b).map((b) => from(b, x, y)));
      if (d > 1) continue;
      const v = noise(160, x >> 1, y >> 1);
      if (d === 1 && v < 0.5) continue;
      put(image, x, y, d === 0 && v > 0.3 ? p['sand light'] : p['shallow water light'], 150);
    }
  return image;
}

// Silt: darker earth flecks over whatever grows there, faint.
function silt(p, variant) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = noise(170 + variant, x >> 1, y >> 1);
      if (v < 0.55) put(image, x, y, v < 0.2 ? p['dirt dark'] : p['dirt'], 80);
    }
  return image;
}

// The wrack line: 2 px dots of straw and dark litter every 5 px, 2 px in from each side given.
function line(p, mask) {
  const image = createImage(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      for (const b of SIDES) {
        if (!(mask & b) || from(b, x, y) > 3 || from(b, x, y) < 2) continue;
        const along = b === 1 || b === 4 ? x : y;
        if (along % 5 > 1) continue;
        put(image, x, y, (along / 5) % 2 < 1 ? p['straw dark'] : p['leaf litter dark'], 210);
      }
  return image;
}

export function drawFlood(p = readPalette()) {
  const world = {};
  for (const v of [1, 2]) world[`flood.water.${v}`] = water(p, v);
  for (const v of [1, 2]) world[`flood.silt.${v}`] = silt(p, v);
  for (let mask = 1; mask < 16; mask++) {
    world[`flood.edge.${mask}`] = edge(p, mask);
    world[`flood.line.${mask}`] = line(p, mask);
  }
  return { 'tiles-world': world };
}

if (isMain(import.meta.url)) {
  for (const [sheet, frames] of Object.entries(drawFlood())) {
    const out = path.join(root, 'art/src', sheet);
    mkdirSync(out, { recursive: true });
    for (const [name, image] of Object.entries(frames))
      writeFileSync(path.join(out, `${name}.png`), encodePng(image));
    console.log(`${sheet}: drew ${Object.keys(frames).length} flood frames into ${out}`);
  }
}
