// 6D Slice 6 part 2 (V-257) stand-ins, until Slice 8's art pass, drawn into art/src/buildings/:
// `furn.stall` (a trestle under a striped awning) and `furn.market-cross` (a stone shaft and cross
// on stepped plinths). Colours only from art/palette.gpl, a 1 px ink outline.
// Usage: node tools/draw-market.mjs, then node tools/pack-sheet.mjs buildings
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, root } from './lib.mjs';
import { encodePng } from './png.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { canvas, outline } from './draw-furniture.mjs';

export function marketBuildings(p = readPalette()) {
  const stall = canvas();
  for (const x of [5, 25]) stall.rect(x, 10, 2, 20, p['ui oak dark']);
  stall.rect(4, 18, 24, 6, p['ui oak']);
  stall.rect(4, 18, 24, 1, p['ui oak light']);
  for (let x = 3; x < 29; x += 4) {
    stall.rect(x, 4, 2, 7, p['ui ember']);
    stall.rect(x + 2, 4, 2, 7, p['straw light']);
  }
  stall.rect(3, 11, 26, 1, p['ui oak dark']);
  const cross = canvas();
  cross.rect(6, 25, 20, 5, p['rock dark']);
  cross.rect(9, 21, 14, 5, p.rock);
  cross.rect(14, 4, 4, 18, p.rock);
  cross.rect(14, 4, 1, 18, p['rock light']);
  cross.rect(9, 8, 14, 4, p.rock);
  cross.rect(9, 8, 14, 1, p['rock light']);
  return {
    'furn.stall': outline(stall.img, p.ink),
    'furn.market-cross': outline(cross.img, p.ink),
  };
}

if (isMain(import.meta.url)) {
  const out = path.join(root, 'art/src/buildings');
  mkdirSync(out, { recursive: true });
  for (const [name, img] of Object.entries(marketBuildings()))
    writeFileSync(path.join(out, `${name}.png`), encodePng(img));
  console.log('market: drew furn.stall, furn.market-cross');
}
