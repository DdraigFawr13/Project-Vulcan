// Draws the Defences row's stand-ins (P8 Slice 3 part 2, V-385; docs/ART.md) into
// art/src/buildings/, until the threats art pass (Phase 8 Slice 10): `furn.guard-post` (a stake
// shelter: four oak posts, a hurdle back, a plank roof and a hung horn) and `furn.watch-post` (a
// raised oak platform on four legs with a ladder and a rail); part 3 `furn.weapon-rack`. Colours only from art/palette.gpl, a
// 1 px ink outline, top-down at the walls' three-quarter angle.
// Usage: node tools/draw-defence.mjs, then node tools/pack-sheet.mjs buildings
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMain, root } from './lib.mjs';
import { encodePng } from './png.mjs';
import { readPalette } from './draw-tiles-base.mjs';
import { canvas, outline } from './draw-furniture.mjs';

export function defenceBuildings(p = readPalette()) {
  const post = canvas();
  // The hurdle back: woven withies between two posts.
  post.rect(5, 10, 22, 12, p['ui oak dark']);
  for (let y = 11; y < 22; y += 3) post.rect(6, y, 20, 1, p['ui oak light']);
  // Four posts and a plank roof.
  for (const x of [4, 26]) post.rect(x, 6, 3, 22, p['ui oak']);
  for (const x of [4, 26]) post.rect(x, 6, 1, 22, p['ui oak light']);
  post.rect(2, 3, 28, 4, p['ui oak']);
  post.rect(2, 3, 28, 1, p['ui oak light']);
  post.rect(2, 6, 28, 1, p['ui oak dark']);
  // A horn hung on the right post, and the ground swept before it.
  post.rect(20, 13, 5, 3, p['straw light']);
  post.rect(24, 12, 2, 5, p['straw dark']);
  post.rect(7, 26, 18, 3, p['dirt dark']);
  const watch = canvas();
  // Four legs, braced, and a ladder up the front.
  for (const x of [5, 25]) watch.rect(x, 10, 3, 21, p['ui oak dark']);
  watch.rect(7, 20, 18, 2, p['ui oak dark']);
  for (const x of [13, 18]) watch.rect(x, 12, 1, 19, p['ui oak']);
  for (let y = 14; y < 31; y += 3) watch.rect(13, y, 6, 1, p['ui oak light']);
  // The platform and its rail.
  watch.rect(3, 3, 26, 9, p['ui oak']);
  for (let x = 4; x < 29; x += 4) watch.rect(x, 4, 1, 7, p['ui oak dark']);
  watch.rect(3, 3, 26, 1, p['ui oak light']);
  watch.rect(3, 0, 2, 4, p['ui oak dark']);
  watch.rect(27, 0, 2, 4, p['ui oak dark']);
  watch.rect(3, 0, 26, 1, p['ui oak light']);
  // Part 3 (V-386): a weapon rack against a wall: an oak frame with two rails, two spears and a
  // bow upright in it, a round shield hung on the left post.
  const rack = canvas();
  for (const x of [4, 26]) rack.rect(x, 4, 3, 25, p['ui oak dark']);
  for (const y of [8, 22]) rack.rect(4, y, 25, 2, p['ui oak']);
  for (const y of [8, 22]) rack.rect(4, y, 25, 1, p['ui oak light']);
  for (const x of [11, 15]) {
    rack.rect(x, 3, 1, 26, p['ui oak light']);
    rack.rect(x - 1, 1, 3, 3, p['ui iron light']);
  }
  rack.rect(20, 4, 1, 24, p['ui oak']);
  rack.rect(22, 6, 1, 20, p['straw light']);
  rack.rect(2, 12, 7, 7, p['ui oak']);
  rack.rect(4, 14, 3, 3, p['straw dark']);
  rack.rect(6, 28, 20, 2, p['dirt dark']);
  return {
    'furn.guard-post': outline(post.img, p.ink),
    'furn.watch-post': outline(watch.img, p.ink),
    'furn.weapon-rack': outline(rack.img, p.ink),
  };
}

if (isMain(import.meta.url)) {
  const out = path.join(root, 'art/src/buildings');
  mkdirSync(out, { recursive: true });
  for (const [name, img] of Object.entries(defenceBuildings()))
    writeFileSync(path.join(out, `${name}.png`), encodePng(img));
  console.log('defence: drew furn.guard-post, furn.watch-post, furn.weapon-rack');
}
