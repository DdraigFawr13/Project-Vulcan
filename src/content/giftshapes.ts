// The gilt school marks' shapes (P7 Slice 5, V-338 q1) as SVG path data on a 16 px box: one home
// for the UI's inline marks (ui `giftmarks.ts`) and the map's ward marks (render `giftshapes.ts`).
export const SHAPES: Record<string, string> = {
  fire: 'M8 1c2 4 5 5 5 9a5 5 0 0 1-10 0c0-3 3-4 3-7 1 2 2 2 2-2z',
  water: 'M8 1c3 5 5 7 5 9a5 5 0 0 1-10 0c0-2 2-4 5-9z',
  earth: 'M1 14 6 5l3 4 2-3 4 8z',
  air: 'M2 5h8a2 2 0 1 0-2-2M2 9h11a2 2 0 1 1-2 2M2 13h6',
  life: 'M3 13C3 6 8 3 13 3c0 6-4 10-10 10zM3 13 9 7',
  mind: 'M1 8c3-5 11-5 14 0-3 5-11 5-14 0z',
  gift: 'M8 1 15 8 8 15 1 8z',
};
