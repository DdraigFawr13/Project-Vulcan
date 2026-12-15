// The P7 Slice 6 (V-343) still and its draughts, script-drawn stand-ins (docs/ART.md): `furn.still`,
// a clay pot on a small stone hearth against a wall with a copper pipe running to a wooden
// cooling tub, and the `items` frames `item.draught-fever` (a stoppered clay bottle with a red
// thread), `item.draught-sleep` (a dark bottle with a blue thread), `item.draught-salve` (part 4b: a squat
// clay pot tied with a green thread) and, for enchanting (part 2),
// `item.aura-stone` (a slate stone with a violet vein). Colours only from
// art/palette.gpl, a 1 px ink outline, lit from the top left like the loom.
// Usage: node tools/draw-still.mjs, then node tools/draw-items.mjs and node tools/pack-sheet.mjs
// buildings / items.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, root } from './lib.mjs';
import { encodePng } from './png.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { canvas, outline } from './draw-furniture.mjs';
import { surface } from './draw-items-surface.mjs';

export function stillBuildings(p = readPalette()) {
  const s = canvas();
  // The stone hearth under the pot, with embers.
  s.rect(3, 20, 14, 8, p['rock dark']);
  s.rect(4, 20, 12, 7, p.rock);
  s.rect(4, 20, 12, 1, p['rock light']);
  s.rect(7, 24, 6, 3, p['ui ember dark']);
  s.rect(8, 24, 4, 2, p['ui ember']);
  s.put(9, 24, p['ui ember light']);
  // The round clay pot and its lid.
  s.disc(10, 15, 6, p['sandstone dark']);
  s.disc(9.5, 14.5, 5, p.sandstone);
  s.rect(6, 11, 3, 2, p['sandstone light']);
  s.rect(7, 7, 6, 3, p['sandstone dark']);
  s.rect(8, 7, 4, 1, p['sandstone light']);
  // The copper pipe from the lid down into the tub.
  for (let i = 0; i < 10; i += 1) {
    s.put(13 + i, 8 + (i >> 1), p.malachite);
    s.put(13 + i, 7 + (i >> 1), p.gold);
  }
  s.rect(22, 12, 1, 6, p.gold);
  s.rect(23, 12, 1, 6, p.malachite);
  // The wooden cooling tub, banded with iron, water at its top.
  s.rect(18, 16, 11, 12, p['ui oak dark']);
  s.rect(19, 16, 9, 11, p['ui oak']);
  s.rect(19, 16, 1, 11, p['ui oak light']);
  for (const y of [19, 24]) s.rect(18, y, 11, 1, p['ui iron dark']);
  s.rect(19, 16, 9, 2, p['shallow water']);
  s.rect(20, 16, 4, 1, p['shallow water light']);
  // A cup catching the drip.
  s.rect(24, 28, 4, 3, p['sandstone dark']);
  s.rect(25, 28, 2, 1, p['sand light']);
  return { 'furn.still': outline(s.img, p.ink) };
}

/** The two draughts: a stoppered bottle each, told apart by the thread round the neck. */
export function draughtItems(p = readPalette()) {
  const bottle = (body, lit, thread) => {
    const s = surface();
    s.ell(16, 27, 7, 2, p['grass dark']);
    s.ell(16, 19, 7, 8, body, lit);
    s.rect(13, 7, 6, 6, body);
    s.rect(14, 7, 1, 5, lit);
    s.rect(13, 10, 6, 2, thread);
    s.rect(14, 4, 4, 3, p['ui oak']);
    s.rect(14, 4, 4, 1, p['ui oak light']);
    s.rect(11, 15, 2, 4, lit);
    s.outline(p.ink);
    return s.image;
  };
  return {
    'item.draught-fever': bottle(p.sandstone, p['sandstone light'], p['gem red']),
    'item.draught-sleep': bottle(p['slate dark'], p.slate, p['aura water']),
    'item.draught-salve': salvePot(p),
    'item.aura-stone': auraStone(p),
  };
}

/** Part 4b's beast salve: a squat clay pot, its lid tied down with a green thread. */
function salvePot(p) {
  const s = surface();
  s.ell(16, 27, 8, 2, p['grass dark']);
  s.ell(16, 21, 8, 6, p.sandstone, p['sandstone light']);
  s.rect(10, 13, 12, 3, p['ui oak']);
  s.rect(10, 13, 12, 1, p['ui oak light']);
  s.rect(9, 16, 14, 2, p['aura life']);
  s.rect(11, 19, 2, 4, p['sandstone light']);
  s.outline(p.ink);
  return s.image;
}

/** Part 2's aura stone: a grey slate stone dug at an aura spot, veined with a faint violet glow. */
function auraStone(p) {
  const s = surface();
  s.ell(16, 26, 9, 2, p['grass dark']);
  s.ell(16, 19, 9, 7, p.slate, p['slate light']);
  s.rect(10, 18, 5, 1, p['aura mind']);
  s.rect(14, 19, 4, 1, p['aura mind']);
  s.rect(18, 20, 4, 1, p['aura mind']);
  s.rect(12, 14, 3, 2, p['slate light']);
  s.outline(p.ink);
  return s.image;
}

if (isMain(import.meta.url)) {
  const out = path.join(root, 'art/src/buildings');
  mkdirSync(out, { recursive: true });
  for (const [name, img] of Object.entries(stillBuildings()))
    writeFileSync(path.join(out, `${name}.png`), encodePng(img));
  console.log('still: drew furn.still');
}
