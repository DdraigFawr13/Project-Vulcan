// The 6E Slice 8 (V-329) marks on the land, `items` frames (tools/draw-items.mjs): the stocks, the
// gibbet empty and with a shroud hanging (never a body in detail), a cairn, a carved stone, an
// outlaws' camp and a hermit's cell; and the boards on the hall's wall (P8 Slice 11). Script-drawn stand-ins under the PixelLab finals.
import { surface } from './draw-items-surface.mjs';

export function markItems(p) {
  const frames = {};
  const icon = (name, draw) => {
    const s = surface();
    draw(s);
    s.outline(p.ink);
    frames[name] = s.image;
  };
  const shadow = (s, cx, cy, rx) => s.ell(cx, cy, rx, 2, p['grass dark']);
  woodMarks(p, icon, shadow);
  stoneMarks(p, icon, shadow);
  return frames;
}

/** The stocks and the gibbet, empty and with a shroud. */
function woodMarks(p, icon, shadow) {
  icon('mark.stocks', (s) => {
    shadow(s, 16, 27, 11);
    for (const x of [7, 23]) {
      s.rect(x, 14, 3, 14, p['ui oak dark']);
      s.rect(x + 1, 14, 1, 13, p.trunk);
    }
    s.rect(5, 15, 23, 6, p['ui oak dark']);
    s.rect(6, 16, 21, 2, p['dirt light']);
    s.rect(6, 18, 21, 2, p.trunk);
    for (const x of [10, 16, 22]) s.rect(x, 17, 2, 2, p.darkness);
  });
  const gibbet = (s, hung) => {
    shadow(s, 16, 29, 10);
    s.rect(9, 4, 3, 26, p['ui oak dark']);
    s.rect(10, 4, 1, 25, p.trunk);
    s.rect(9, 4, 16, 3, p['ui oak dark']);
    s.rect(10, 5, 14, 1, p['dirt light']);
    for (let i = 0; i < 6; i += 1) {
      s.put(11 + i, 12 - i, p['ui oak dark']);
      s.put(12 + i, 12 - i, p.trunk);
    }
    s.rect(7, 27, 7, 3, p['ui oak dark']);
    s.rect(21, 7, 1, hung ? 6 : 5, p['straw dark']);
    if (hung) {
      // A dark shroud only (V-329 default): no face, no hands.
      s.rect(19, 13, 5, 13, p['ui oak dark']);
      s.rect(20, 13, 3, 12, p['ui oak']);
      s.rect(19, 13, 5, 2, p['ui oak grain']);
    }
  };
  icon('mark.gibbet', (s) => gibbet(s, false));
  icon('mark.gibbet.hung', (s) => gibbet(s, true));
}

/** The cairn, the carved stone, the camp and the cell. */
function stoneMarks(p, icon, shadow) {
  icon('mark.cairn', (s) => {
    shadow(s, 16, 27, 12);
    for (const [x, y, w, h] of [
      [9, 23, 4, 3],
      [16, 24, 4.5, 3],
      [24, 23, 4, 3],
      [12, 18, 4, 3],
      [20, 18, 4, 3],
      [15.5, 13, 4.5, 3],
      [16, 8, 3, 2.5],
    ])
      s.ell(x, y, w, h, p['gravel'], p['gravel light'], p['gravel dark']);
  });
  icon('mark.carved', (s) => {
    shadow(s, 16, 28, 9);
    s.rect(10, 6, 12, 22, p['limestone dark']);
    s.rect(11, 5, 10, 22, p.limestone);
    s.rect(11, 5, 3, 22, p['limestone light']);
    for (const y of [9, 13, 17, 21]) {
      s.rect(14, y, 5, 1, p['limestone joint']);
      s.put(16, y + 1, p['limestone joint']);
    }
  });
  // Three carved boards on the inner face of a north wall, the foot of its tile, ember in their
  // cuts (P8 Slice 11).
  icon('mark.board', (s) => {
    for (const x of [4, 13, 22]) {
      s.rect(x, 23, 7, 8, p['ui oak']);
      s.rect(x, 23, 7, 1, p['dirt light']);
      s.rect(x + 1, 25, 5, 3, p['cloth night']);
      s.rect(x + 1, 28, 5, 1, p['cloth ember']);
    }
  });
  icon('mark.camp', (s) => {
    shadow(s, 16, 28, 12);
    // A lean-to of hides on two poles, a small fire before it.
    for (let i = 0; i < 16; i += 1)
      s.rect(6 + i, 10 + i, 16 - i, 1, i % 4 ? p.trunk : p['dirt dark']);
    s.line(6, 26, 14, 8, p['ui oak dark']);
    s.line(22, 26, 14, 8, p['ui oak dark']);
    s.ell(24, 25, 3, 2, p['gravel dark'], p.gravel);
    s.rect(23, 22, 2, 2, p['gem red']);
    s.put(24, 21, p.amber);
  });
  icon('mark.cell', (s) => {
    shadow(s, 16, 28, 12);
    // A turf-roofed hut of rough stone, a dark door.
    s.rect(6, 15, 20, 13, p['rock dark']);
    s.rect(7, 15, 18, 12, p.rock);
    for (const [x, y] of [
      [9, 18],
      [15, 21],
      [21, 17],
      [11, 24],
      [20, 24],
    ])
      s.rect(x, y, 3, 1, p['rock light']);
    s.ell(16, 13, 12, 5, p['grass dark'], p.grass);
    s.rect(14, 20, 5, 8, p.darkness);
  });
}
