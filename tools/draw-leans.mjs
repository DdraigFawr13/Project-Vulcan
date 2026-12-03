// 6U Slice 3 (V-276 q4) stand-ins for the leans' small work places, drawn into art/src/buildings/:
// `furn.smoke-rack` (fish hung on a pole frame over embers), `furn.fulling-floor` (a stone floor
// with a trough and a bolt of cloth), `furn.saw-pit` (a pit with a log across it on trestles) and
// `furn.stone-yard` (dressed blocks stacked on a slab); 6U Slice 4 (V-279 q3): `furn.ore-floor`
// (rust ore heaped on a stone floor by a hammer), `furn.salt-shed` (a lean-to over white salt
// blocks), `furn.drying-rack` (hides stretched on a frame) and `furn.ring-stones` (standing stones
// round an offering ledge). Colours only from art/palette.gpl, a 1 px ink outline. Usage: node
// tools/draw-leans.mjs, then node tools/pack-sheet.mjs buildings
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
    ...leanWorks2(p),
    'furn.smoke-rack': outline(rack.img, p.ink),
    'furn.fulling-floor': outline(floor.img, p.ink),
    'furn.saw-pit': outline(pit.img, p.ink),
    'furn.stone-yard': outline(yard.img, p.ink),
  };
}

/** Part 2's work places (6U Slice 4). */
function leanWorks2(p) {
  const ore = canvas();
  ore.rect(2, 18, 28, 10, p.rock);
  ore.rect(2, 18, 28, 1, p['rock light']);
  for (const [x, y, w] of [
    [5, 12, 10],
    [7, 9, 6],
    [17, 14, 9],
  ]) {
    ore.rect(x, y, w, 30 - y - 10, p['sandstone dark']);
    ore.rect(x + 1, y, w - 2, 2, p['ui ember dark']);
  }
  ore.rect(20, 6, 2, 10, p['oak dark']);
  ore.rect(17, 5, 8, 3, p['ui iron']);
  const shed = canvas();
  shed.rect(3, 6, 26, 4, p['straw dark']);
  shed.rect(3, 6, 26, 1, p.straw);
  for (const x of [4, 26]) shed.rect(x, 10, 2, 18, p['oak dark']);
  for (const [x, y] of [
    [8, 20],
    [15, 20],
    [11, 14],
  ])
    (shed.rect(x, y, 7, 6, p['snow light']), shed.rect(x, y + 5, 7, 1, p['snow shade']));
  const dry = canvas();
  for (const x of [4, 26]) dry.rect(x, 4, 2, 24, p['oak dark']);
  dry.rect(3, 5, 26, 2, p.oak);
  for (const [x, w] of [
    [7, 8],
    [17, 8],
  ]) {
    dry.rect(x, 8, w, 14, p['sandstone dark']);
    dry.rect(x + 1, 9, w - 2, 12, p.sandstone);
    dry.rect(x + 3, 21, 2, 3, p['sandstone dark']);
  }
  const ring = canvas();
  ring.rect(6, 22, 20, 5, p['grass dark']);
  for (const [x, y] of [
    [4, 10],
    [12, 6],
    [20, 6],
    [26, 10],
  ]) {
    ring.rect(x, y, 4, 16, p.slate);
    ring.rect(x, y, 1, 16, p['slate light']);
  }
  ring.rect(11, 20, 10, 4, p.limestone);
  ring.rect(11, 20, 10, 1, p['limestone light']);
  ring.rect(14, 17, 2, 3, p['ui page light']);
  ring.rect(14, 16, 2, 1, p['ui ember light']);
  ring.rect(18, 25, 6, 2, p['aura water']);
  return {
    'furn.ore-floor': outline(ore.img, p.ink),
    'furn.salt-shed': outline(shed.img, p.ink),
    'furn.drying-rack': outline(dry.img, p.ink),
    'furn.ring-stones': outline(ring.img, p.ink),
  };
}

if (isMain(import.meta.url)) {
  const out = path.join(root, 'art/src/buildings');
  mkdirSync(out, { recursive: true });
  for (const [name, img] of Object.entries(leanWorks()))
    writeFileSync(path.join(out, `${name}.png`), encodePng(img));
  console.log(`leans: drew ${Object.keys(leanWorks()).join(', ')}`);
}
