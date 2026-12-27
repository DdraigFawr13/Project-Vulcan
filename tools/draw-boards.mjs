// Draws the boards of the hall wall (P8 Slice 11, V-446): for each kind of tale and each level of its
// telling, a small plank with dark shapes cut into it and firelight on the lower edge of each cut.
// Beasts, the grave marker and the cart are cut from the game's own sprites; the rest are the shapes
// below. Stand-ins until an art pass. One sheet, a row a kind (src/ui/boardkinds.ts) and a column a
// level, baked with the other cloth pieces by draw-ui.mjs. Deterministic.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { root } from './lib.mjs';
import { createImage, decodePng } from './png.mjs';
import { noise } from './draw-nature.mjs';
import { BOARD_KINDS, BOARD_LEVELS } from '../src/ui/boardkinds.ts';

export const BOARD = { w: 52, h: 36 };

const SHAPES = {
  man: '..##..|.####.|.####.|..##..|.####.|######|######|#.##.#|..##..|.####.|.#..#.|.#..#.|##..##',
  child: '.##.|.##.|####|####|.##.|#..#',
  spearman:
    '..##...#|.####..#|.####..#|..##...#|.####..#|########|######.#|#.##...#|..##...#|.####..#|.#..#..#|.#..#..#|##..##.#',
  fallen: '..........##.|#..#########.|############.|#..#####..##.',
  house:
    '.........##.........|.......######.......|.....##########.....|...##############...|.##################.|####################|..################..|..####..####..###..|..####..####..###..|..########....####..|..########....####..|..########....####..|..########....####..',
  hut: '.....##.....|...######...|.##########.|############|.##########.|.###.######.|.######..##.|.######..##.|.######..##.',
  flame:
    '...#....|..##....|..##..#.|.####.#.|.#######|########|###.####|##...###|.##..##.|..####..',
  spark: '..#..|.##..|.###.|#####|##.##|.###.',
  crow: '#.......#|##.....##|.###.###.|..#####..|...###...|....#....',
  bowl: '##########|.########.|..######..|...####...',
  pot: '..########..|############|.##########.|.##########.|..########..|..#......#..',
  bed: '#.............|#.##..........|#.##########..|#############.|##############|#............#',
  pine: '....##....|...####...|..######..|...####...|..######..|.########.|..######..|.########.|##########|....##....|....##....',
  hills:
    '.........###..............|.......#######......##....|.....##########..#######..|...######################.|##########################',
  tower:
    '.######.|.######.|########|.##..##.|.######.|.######.|.##..##.|.######.|.######.|.######.|.##..##.|.##..##.',
  stone: '.####.|######|######|######|######|######|######|######|######|######',
  sack: '...##...|..####..|...##...|.######.|########|########|########|.######.',
  flake: '#.#|.#.|#.#',
  claw: '#..#..#|#..#..#|.#..#..|.#..#..|..#..#.',
};

const shape = (name) => {
  const rows = SHAPES[name].split('|');
  const at = [];
  rows.forEach((l, y) => [...l].forEach((c, x) => c === '#' && at.push([x, y])));
  return { at, w: rows[0].length, h: rows.length };
};

/** Frame `name` of a packed sheet as a shape, `scale` as big, cut to what it shows. */
function sprite(sheet, name, scale) {
  const { frames } = JSON.parse(readFileSync(path.join(root, `public/art/${sheet}.json`), 'utf8'));
  const { frame } = frames[name];
  const { data, width } = decodePng(readFileSync(path.join(root, `public/art/${sheet}.png`)));
  const on = (x, y) => data[((frame.y + y) * width + frame.x + x) * 4 + 3] > 100;
  const all = [];
  for (let y = 0; y < Math.floor(frame.h * scale); y++)
    for (let x = 0; x < Math.floor(frame.w * scale); x++)
      if (on(Math.floor(x / scale), Math.floor(y / scale))) all.push([x, y]);
  const [left, top] = [0, 1].map((i) => Math.min(...all.map((p) => p[i])));
  const at = all.map(([x, y]) => [x - left, y - top]);
  const [w, h] = [0, 1].map((i) => Math.max(...at.map((p) => p[i])) + 1);
  return { at, w, h };
}

const flip = ({ at, w, h }) => ({ at: at.map(([x, y]) => [w - 1 - x, y]), w, h });

/** Everything a scene may use: `[shape, middle x, foot y]`. */
function pieces() {
  const all = Object.fromEntries(Object.keys(SHAPES).map((k) => [k, shape(k)]));
  const wild = (name, scale) => sprite('sprites-wild', `animal.${name}.e.0`, scale);
  Object.assign(all, {
    wolf: wild('wolf', 0.95),
    wolfling: wild('wolf', 0.62),
    bear: wild('bear', 0.95),
    bearling: wild('bear', 0.7),
    boar: wild('boar', 0.8),
    great: wild('twrch', 1),
    dragon: sprite('sprites-great', 'animal.dragon.e.0', 0.2),
    wyrm: sprite('sprites-great', 'animal.dragon.e.0', 0.27),
    marker: sprite('items', 'grave.marker', 0.95),
    cart: sprite('items', 'cart', 0.75),
  });
  for (const k of Object.keys(all)) all[`${k}<`] = flip(all[k]);
  return all;
}

const FOOT = 32;
const men = (...xs) => xs.map((x) => ['man', x, FOOT]);
const spears = (...xs) => xs.map((x) => ['spearman', x, FOOT]);
const beast = (big, small) => [
  [[`${small}<`, 14, FOOT], ...men(42)],
  [[small, 14, FOOT], ...men(40)],
  [[big, 17, FOOT], ...men(43)],
  [
    [small, 12, 16],
    [small, 11, FOOT],
    [`${small}<`, 40, 16],
    [`${small}<`, 41, FOOT],
    ['man', 26, 25],
  ],
];

/** Each kind's scene at each level, mildest first; a kind with fewer repeats its last. */
const SCENES = {
  'beast-wolf': beast('wolf', 'wolfling'),
  'beast-cave-bear': beast('bear', 'bearling'),
  death: [
    [['marker', 26, FOOT]],
    [['marker', 26, FOOT], ...men(8, 44)],
    [['marker', 26, FOOT], ...men(8, 44), ['crow', 26, 10]],
    [['marker', 14, FOOT], ...men(27), ['spearman', 43, FOOT], ['crow', 14, 9]],
  ],
  'hungry-winter': [
    [['bowl', 26, FOOT], ...men(8)],
    [['bowl', 26, FOOT], ...men(8, 44), ['flake', 18, 9], ['flake', 34, 7], ['flake', 26, 15]],
    [['bowl', 26, FOOT], ...men(8, 44), ['crow', 26, 18], ['crow', 14, 10], ['crow', 38, 10]],
  ],
  brawl: [men(12, 40), men(22, 30), [['fallen', 34, FOOT], ...men(18)]],
  left: [
    [['hills', 38, 18], ...men(12)],
    [['hills', 38, 18], ...men(22), ['house', 11, FOOT]],
    [['hills', 38, 14], ...men(20, 30, 40), ['hut', 7, FOOT]],
  ],
  'below-killed': [
    [['boar', 14, FOOT], ...spears(41)],
    [['great', 17, FOOT], ...spears(36, 46)],
    [
      ['great', 17, 31],
      ['claw', 26, 8],
      ['great<', 38, 18],
      ['child', 40, FOOT],
      ['child', 47, FOOT],
    ],
  ],
  'raid-paid': [
    [['sack', 26, FOOT], ...men(10), ...spears(42)],
    [['sack', 22, FOOT], ['sack', 31, FOOT], ...men(8), ...spears(44)],
    [['cart', 22, FOOT], ...spears(40, 48), ['spearman', 6, FOOT]],
  ],
  'raid-took': [
    [['sack', 18, FOOT], ...spears(36)],
    [['cart', 18, FOOT], ...spears(38, 47)],
    [['cart', 14, FOOT], ['sack', 29, FOOT], ...spears(38, 47), ['flame', 40, 15]],
  ],
  'raid-broke': [
    [...spears(10), ['man', 42, FOOT]],
    [...spears(8, 18), ...men(38, 46)],
    [...spears(6, 15, 24), ['fallen', 41, FOOT], ['spearman', 36, 17], ['spearman', 46, 17]],
  ],
  'dragon-came': [
    [['dragon', 20, 30], ...men(46)],
    [['wyrm', 24, 32], ...men(48)],
    [
      ['wyrm', 26, 24],
      ['child', 6, FOOT],
      ['child', 14, FOOT],
      ['flame', 44, FOOT],
    ],
  ],
  'dragon-paid': [
    [
      ['dragon', 18, 30],
      ['sack', 42, FOOT],
    ],
    [
      ['wyrm', 20, 32],
      ['sack', 40, FOOT],
      ['man', 48, FOOT],
    ],
    [
      ['wyrm', 24, 25],
      ['sack', 36, FOOT],
      ['sack', 45, FOOT],
      ['child', 6, FOOT],
    ],
  ],
  'dragon-hurt': [
    [['dragon', 20, 22], ...men(46)],
    [['dragon', 20, 24], ...spears(38, 47)],
    [['wyrm', 22, 24], ...spears(47), ['spark', 14, FOOT], ['spark', 28, FOOT]],
  ],
  'dragon-killed': [
    [['dragon', 20, FOOT], ...men(46)],
    [['wyrm', 22, FOOT], ...spears(47)],
    [['wyrm', 24, 28], ...spears(47), ['hills', 14, 34], ['hills', 38, 34]],
  ],
  'fire-out': [
    [
      ['house', 24, FOOT],
      ['spark', 24, 18],
    ],
    [['house', 24, FOOT], ['flame', 18, 20], ['flame', 30, 20], ...men(45)],
    [
      ...[
        ['hut', 9, FOOT],
        ['hut', 26, FOOT],
        ['hut', 43, FOOT],
      ],
      ...[
        ['flame', 9, 23],
        ['flame', 26, 23],
        ['flame', 43, 23],
        ['spark', 17, 11],
        ['spark', 35, 11],
      ],
    ],
  ],
  outbreak: [
    [['bed', 22, FOOT], ...men(42)],
    [
      ['bed', 14, FOOT],
      ['bed', 38, FOOT],
      ['bed', 14, 18],
      ['bed', 38, 18],
    ],
    [
      ['bed', 12, FOOT],
      ['bed', 12, 18],
      ['spearman', 31, FOOT],
      ['marker', 44, FOOT],
    ],
  ],
  famine: [
    [['pot', 26, FOOT], ...men(8)],
    [['pot', 26, FOOT], ['flame', 26, 25], ...men(8, 44)],
    [
      ['crow', 12, 9],
      ['crow', 26, 13],
      ['crow', 40, 9],
      ['child', 14, FOOT],
      ['child', 26, FOOT],
      ['child', 38, FOOT],
    ],
  ],
  'turning-hard': [
    [['pine', 14, FOOT], ...men(34)],
    [['pine', 9, FOOT], ['pine', 43, FOOT], ...men(22, 31)],
    [
      ['marker', 10, FOOT],
      ['pine', 43, FOOT],
      ['child', 26, FOOT],
      ['child', 33, FOOT],
      ['crow', 26, 12],
    ],
  ],
  'turning-feud': [
    [
      ['hut', 9, FOOT],
      ['hut', 43, FOOT],
    ],
    [['hut', 8, FOOT], ['hut', 44, FOOT], ...men(20, 32)],
    [
      ['hut', 7, FOOT],
      ['hut', 45, FOOT],
      ['spearman', 21, FOOT],
      ['spearman<', 31, FOOT],
      ['spark', 26, 11],
    ],
  ],
  'great-work': [
    [['stone', 26, FOOT], ...men(40)],
    [['tower', 26, FOOT], ['stone', 14, FOOT], ['stone', 38, FOOT], ...men(47)],
    [
      ['tower', 26, 22],
      ['tower', 26, 33],
      ['stone', 15, FOOT],
      ['stone', 37, FOOT],
      ['child', 6, FOOT],
      ['child', 46, FOOT],
    ],
  ],
};

/** The pixels `scene` cuts out of a plank, clear of its rim, as a set of y * w + x. */
function cutOf(all, scene) {
  const { w, h } = BOARD;
  const inside = ([x, y]) => x >= 2 && y >= 2 && x < w - 2 && y < h - 2;
  const at = scene.flatMap(([name, mid, foot]) => {
    const s = all[name];
    return s.at.map(([x, y]) => [Math.round(mid - s.w / 2) + x, foot - s.h + y]);
  });
  return new Set(at.filter(inside).map(([x, y]) => y * w + x));
}

/** One plank of `scene` at (ox, oy) of `put`'s sheet; `seed` picks its grain. */
function board(put, all, scene, [ox, oy], seed, p) {
  const { w, h } = BOARD;
  const cut = cutOf(all, scene);
  const wood = p['ui oak'].map((v, i) => Math.round(v * 0.72 + p['ui oak dark'][i] * 0.28));
  const dark = p['ui oak dark'].map((v) => Math.round(v * 0.6));
  const ember = (more) => p['cloth ember'].map((v) => Math.min(255, v + more));
  const rim = (x, y) => x === 0 || y === 0 || x === w - 1 || y === h - 1;
  // Firelight from below: the edge under a cut is brightest, the one to its right less.
  const colour = (x, y) => {
    const at = y * w + x;
    if (cut.has(at)) return p['cloth night'];
    if (rim(x, y)) return dark;
    if (cut.has(at - w)) return ember(60);
    if (cut.has(at - w - 1)) return ember(25);
    if (y % 9 === 8) return dark;
    const grain = Math.round((noise(seed, x >> 2, y) - 0.5) * 14);
    return wood.map((v) => Math.max(0, v + grain));
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(ox + x, oy + y, colour(x, y));
}

/** The sheet of every board. */
export function drawBoards(p) {
  const { w, h } = BOARD;
  const image = createImage(w * BOARD_LEVELS, h * BOARD_KINDS.length);
  const put = (x, y, c) => image.data.set([...c, 255], (y * image.width + x) * 4);
  const all = pieces();
  BOARD_KINDS.forEach((kind, row) => {
    const scenes = SCENES[kind];
    for (let k = 0; k < BOARD_LEVELS; k++)
      board(
        put,
        all,
        scenes[Math.min(k, scenes.length - 1)],
        [k * w, row * h],
        90 + row * 4 + k,
        p,
      );
  });
  return image;
}
