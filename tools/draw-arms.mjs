// Draws the arms placeholder frames (P8 Slice 2 part 2, V-376 q4; docs/ART.md) into the items
// sheet, called from tools/draw-items.mjs: `item.war-helm` (a rounded iron cap with a nasal),
// `item.round-shield` (boards with an iron boss and rim), `item.mail-shirt` (rings in rows),
// `item.hunting-bow` (a stave and string), `item.bone-arrows` and `item.iron-arrows` (a sheaf of
// three, fletched, the heads by kind). Colours only from art/palette.gpl, a 1 px ink outline.
import { surface } from './draw-items-surface.mjs';
import { readPalette } from './draw-tiles-base.mjs';

export function armsItems(p = readPalette()) {
  const frames = {};
  const icon = (name, draw) => {
    const s = surface();
    draw(s);
    s.outline(p.ink);
    frames[name] = s.image;
  };
  const iron = [p['slate light'], p.slate, p['slate dark']];
  icon('item.war-helm', (s) => {
    s.ell(16, 27, 9, 2, p['grass dark']);
    s.ell(16, 16, 10, 9, iron[1], iron[0], iron[2]);
    s.rect(6, 17, 21, 8, iron[1]);
    s.rect(6, 22, 21, 3, iron[2]);
    s.rect(6, 17, 21, 1, iron[0]);
    s.rect(15, 17, 3, 9, iron[2]);
    s.rect(16, 17, 1, 8, iron[0]);
    s.put(11, 11, p['snow light']);
  });
  icon('item.round-shield', (s) => {
    s.ell(16, 16, 12, 12, p['ui oak dark']);
    s.ell(16, 16, 11, 11, p['ui oak'], p['ui oak light'], p['ui oak dark']);
    for (const x of [10, 16, 22]) s.line(x, 6, x, 26, p['ui oak grain']);
    s.ell(16, 16, 3.5, 3.5, iron[1], iron[0], iron[2]);
    s.put(15, 15, p['snow light']);
  });
  icon('item.mail-shirt', (s) => {
    s.rect(9, 7, 14, 20, iron[2]);
    s.rect(4, 7, 6, 10, iron[2]);
    s.rect(22, 7, 6, 10, iron[2]);
    for (let y = 8; y < 26; y += 2)
      for (let x = (y / 2) % 2 ? 9 : 10; x < 23; x += 2) s.put(x, y, iron[0]);
    for (let y = 8; y < 16; y += 2) {
      s.put(6, y, iron[0]);
      s.put(25, y, iron[0]);
    }
    s.rect(13, 6, 6, 2, p['ui oak dark']);
  });
  icon('item.hunting-bow', (s) => {
    for (let y = 4; y <= 28; y++) {
      const bend = Math.round(((y - 16) * (y - 16)) / 24);
      s.put(9 + bend, y, p['dirt dark']);
      s.put(10 + bend, y, p.trunk);
      s.put(11 + bend, y, p['dirt light']);
    }
    s.line(16, 4, 16, 28, p['snow shade']);
    s.rect(10, 14, 2, 4, p['ui oak dark']);
  });
  const sheaf = (name, head) =>
    icon(name, (s) => {
      for (const dx of [-4, 0, 4]) {
        s.line(9 + dx, 27, 21 + dx, 7, p['dirt light']);
        s.rect(21 + dx, 5, 2, 2, head);
        s.put(23 + dx, 4, head);
        s.put(8 + dx, 26, p['snow shade']);
        s.put(10 + dx, 27, p['gem red']);
      }
    });
  sheaf('item.bone-arrows', p.bone);
  sheaf('item.iron-arrows', iron[1]);
  return frames;
}
