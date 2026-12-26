// The sewn picture of each good on the Stores page (8U Slice 4, docs/FIRELIT_CLOTH.md): patches on
// a 100 by 100 pattern, cut in order, each named by its dye in art/palette.gpl. The keys are the
// goods of `work.json` `stock`; the first nine follow the approved drawing's own outlines.
// Drawn by draw-ui.mjs.
const ember = 'cloth ember';
const cream = 'cloth cream';
const wood = 'cloth wood';
const weld = 'cloth weld';
const moss = 'cloth moss';
const red = 'cloth red';
const oak = 'oak light';
const stone = 'gravel light';
const iron = 'floor light';
const steel = 'snow shade';
const water = 'shallow water light';

const block = (x, y, w, h) => `M${x} ${y}L${x + w} ${y} ${x + w} ${y + h} ${x} ${y + h}Z`;
/** An ellipse about (x, y), as four curves. */
const round = (x, y, a, b = a) => {
  const [p, q] = [a * 0.55, b * 0.55];
  return (
    `M${x - a} ${y}C${x - a} ${y - q} ${x - p} ${y - b} ${x} ${y - b}` +
    `C${x + p} ${y - b} ${x + a} ${y - q} ${x + a} ${y}` +
    `C${x + a} ${y + q} ${x + p} ${y + b} ${x} ${y + b}` +
    `C${x - p} ${y + b} ${x - a} ${y + q} ${x - a} ${y}Z`
  );
};
/** Three cast bars, one on two. */
const ingots = (dye) =>
  [
    [6, 56],
    [51, 56],
    [28, 26],
  ].map(([x, y]) => [`M${x + 8} ${y}L${x + 35} ${y} ${x + 43} ${y + 27} ${x} ${y + 27}Z`, dye]);

export const GOODS = {
  logs: [
    [block(8, 58, 84, 21), 'dirt light'],
    [block(8, 38, 84, 21), wood],
    [block(22, 18, 56, 21), 'dirt light'],
    [round(17, 68, 8, 10), cream],
  ],
  stone: [
    ['M8 80C6 56 22 44 40 50C52 26 88 40 92 80Z', stone],
    ['M22 80C22 64 34 60 48 66L52 80Z', 'gravel dark'],
  ],
  candles: [
    [block(34, 40, 15, 46), cream],
    [block(56, 50, 14, 36), cream],
    ['M42 10C51 24 49 34 42 38C35 34 33 24 42 10Z', ember],
    ['M63 24C70 36 69 44 63 48C57 44 56 36 63 24Z', ember],
  ],
  draughts: [
    ['M40 10L60 10 60 36C80 48 84 66 76 86L24 86C16 66 20 48 40 36Z', water],
    ['M22 60L78 60C80 70 78 80 74 86L26 86C22 80 20 70 22 60Z', moss],
  ],
  ale: [
    ['M66 38L86 38 86 72 66 72 66 63 76 63 76 47 66 47Z', wood],
    [block(20, 26, 46, 62), 'dirt light'],
    ['M16 28C16 10 34 8 40 14C50 6 70 12 70 28Z', cream],
  ],
  firewood: [
    ['M14 30L24 24 74 82 62 88Z', wood],
    ['M86 30L76 24 26 82 38 88Z', 'dirt light'],
    ['M50 6C60 26 74 34 66 54C62 66 38 66 34 54C28 36 44 34 50 6Z', ember],
  ],
  seed: [
    ['M22 30C22 18 78 18 78 30L84 88 16 88Z', 'sand dark'],
    ['M50 40C62 48 62 66 50 76C38 66 38 48 50 40Z', oak],
  ],
  flour: [
    ['M20 40C14 60 14 80 22 90L78 90C86 80 86 60 80 40Z', cream],
    ['M20 40C34 20 66 20 80 40C66 50 34 50 20 40Z', 'snow light'],
  ],
  food: [
    ['M8 60C8 30 92 30 92 60C92 80 8 80 8 60Z', weld],
    ['M26 41L31 40 38 66 33 68Z', wood],
    ['M47 37L52 37 56 68 51 69Z', wood],
    ['M66 38L71 39 73 66 68 67Z', wood],
  ],
  clothes: [
    ['M30 14L70 14 94 34 82 50 72 44 76 90 24 90 28 44 18 50 6 34Z', red],
    ['M40 14L50 30 60 14Z', weld],
  ],
  'iron-ingot': ingots(iron),
  'copper-ingot': ingots('needle light'),
  'tin-ingot': ingots(steel),
  'bronze-ingot': ingots(weld),
  // Two rough lumps, one of each metal, as dug.
  'silver-gold': [
    ['M8 78L14 50 34 40 52 52 56 78Z', steel],
    ['M22 60L32 50 42 60 34 68Z', cream],
    ['M44 78L48 44 68 28 88 42 94 78Z', weld],
    ['M62 54L72 42 82 54 72 64Z', cream],
  ],
  herbs: [
    [block(46, 44, 7, 48), wood],
    ['M50 50C30 52 14 40 10 22C30 20 46 30 50 50Z', oak],
    ['M50 50C70 52 86 40 90 22C70 20 54 30 50 50Z', oak],
    ['M50 34C38 26 40 12 50 4C60 12 62 26 50 34Z', red],
    [block(34, 74, 32, 8), weld],
  ],
  spears: [
    ['M20 92L13 86 66 24 73 30Z', wood],
    ['M88 8L84 36 62 20Z', steel],
    [block(26, 66, 14, 9), red],
  ],
  bows: [
    ['M26 6C92 20 92 80 26 94L24 84C72 74 72 26 24 16Z', wood],
    ['M24 10L29 10 29 90 24 90Z', cream],
    [block(62, 42, 18, 16), red],
  ],
  arrows: [
    [block(28, 24, 6, 60), wood],
    [block(66, 24, 6, 60), wood],
    ['M31 4L44 28 18 28Z', steel],
    ['M69 4L82 28 56 28Z', steel],
    ['M31 64L44 72 44 94 31 86 18 94 18 72Z', red],
    ['M69 64L82 72 82 94 69 86 56 94 56 72Z', red],
  ],
  helms: [
    ['M14 66C10 22 34 10 50 10C66 10 90 22 86 66Z', iron],
    [block(8, 60, 84, 14), weld],
    [block(44, 60, 13, 32), iron],
  ],
  shields: [
    [round(50, 50, 42), red],
    [round(50, 50, 30), cream],
    [round(50, 50, 12), iron],
  ],
  mail: [
    ['M30 12L70 12 96 34 84 54 74 46 76 90 24 90 26 46 16 54 4 34Z', 'gravel light'],
    ['M38 12L50 32 62 12Z', wood],
    [block(26, 58, 48, 9), weld],
  ],
};
