// 6U Slice 3 (V-276 q4) stand-ins for the leans' small work places, drawn into art/src/buildings/:
// `furn.smoke-rack` (fish hung on a pole frame over embers), `furn.fulling-floor` (a stone floor
// with a trough and a bolt of cloth), `furn.saw-pit` (a pit with a log across it on trestles) and
// `furn.stone-yard` (dressed blocks stacked on a slab). Colours only from art/palette.gpl, a 1 px
// ink outline. Usage: node tools/draw-leans.mjs, then node tools/pack-sheet.mjs buildings
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, root } from './lib.mjs';
import { encodePng } from './png.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { canvas, outline } from './draw-furniture.mjs';

export function leanWorks(p = readPalette()) {
  const rack = canvas();
  for (const x of [5, 25]) rack.rect(x, 6, 2, 22, p['oak dark']);
  rack.rect(4, 6, 24, 2, p.oak);
  rack.rect(4, 14, 24, 2, p.oak);
  for (let x = 8; x < 25; x += 4) {
    rack.rect(x, 8, 2, 5, p['shallow water light']);
    rack.rect(x, 16, 2, 5, p['shallow water']);
  }
  rack.rect(10, 25, 12, 3, p['ui ember']);
  rack.rect(12, 24, 8, 1, p['ui ember light']);
  const floor = canvas();
  floor.rect(3, 10, 26, 18, p.rock);
  floor.rect(3, 10, 26, 1, p['rock light']);
  for (let y = 15; y < 28; y += 5) floor.rect(3, y, 26, 1, p['rock dark']);
  floor.rect(6, 12, 12, 7, p['oak dark']);
  floor.rect(7, 13, 10, 5, p['shallow water']);
  floor.rect(20, 19, 7, 7, p.bone);
  floor.rect(20, 19, 7, 1, p['ui page light']);
  const pit = canvas();
  pit.rect(3, 12, 26, 16, p['dirt dark']);
  pit.rect(5, 14, 22, 12, p.darkness);
  for (const x of [6, 24]) pit.rect(x, 8, 2, 8, p['oak dark']);
  pit.rect(2, 9, 28, 5, p.trunk);
  pit.rect(2, 9, 28, 1, p.oak);
  pit.rect(15, 4, 2, 22, p['ui iron']);
  const yard = canvas();
  yard.rect(2, 22, 28, 6, p['rock dark']);
  for (const [x, y] of [
    [4, 15],
    [12, 15],
    [20, 15],
    [8, 8],
    [16, 8],
  ]) {
    yard.rect(x, y, 8, 7, p.rock);
    yard.rect(x, y, 8, 1, p['rock light']);
    yard.rect(x + 7, y, 1, 7, p['rock dark']);
  }
  return {
    'furn.smoke-rack': outline(rack.img, p.ink),
    'furn.fulling-floor': outline(floor.img, p.ink),
    'furn.saw-pit': outline(pit.img, p.ink),
    'furn.stone-yard': outline(yard.img, p.ink),
  };
}

if (isMain(import.meta.url)) {
  const out = path.join(root, 'art/src/buildings');
  mkdirSync(out, { recursive: true });
  for (const [name, img] of Object.entries(leanWorks()))
    writeFileSync(path.join(out, `${name}.png`), encodePng(img));
  console.log('leans: drew furn.smoke-rack, furn.fulling-floor, furn.saw-pit, furn.stone-yard');
}
