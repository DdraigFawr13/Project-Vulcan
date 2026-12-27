// Draws the stand-in dragon (P8 Slice 9, V-439; docs/ART.md): into art/src/sprites-great/
// `animal.dragon.<e|w>.<0|1|2>`, 176 x 136 px each (about 5 tiles long): 0 stands on the ground,
// 1 and 2 fly, wings up and wings down. Drawn facing west, `e` its mirror. The card's face is the
// head of frame 0, in art/src/ui/dragon.png and public/art/ui/. Smooth curves are cut to hard pixels,
// lit from the upper left, with a 1 px ink edge. Colours only from art/palette.gpl, no randomness.
// Usage: node tools/draw-dragon.mjs, then node tools/pack-sheet.mjs sprites-great
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readPalette } from './draw-tiles-base.mjs';
import { isMain, root } from './lib.mjs';
import { createImage, encodePng } from './png.mjs';

const [W, H] = [176, 136];

/** A smooth line through `points` (Catmull-Rom), closed into a shape or left open. */
function smooth(points, closed = true, steps = 10) {
  const k = points.length;
  const at = (i) => (closed ? points[(i + k) % k] : points[Math.max(0, Math.min(k - 1, i))]);
  const out = [];
  for (let i = 0; i < (closed ? k : k - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let n = 0; n < steps; n++) {
      const t = n / steps;
      const on = (j) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([on(0), on(1)]);
    }
  }
  return closed ? out : [...out, points[k - 1]];
}

/** The outline of a limb along `way`, as thick at each of its lengths as `radii` say. */
function limb(way, radii) {
  const c = smooth(way, false, 12);
  const [left, right] = [[], []];
  c.forEach(([x, y], i) => {
    const [a, b] = [c[Math.max(0, i - 1)], c[Math.min(c.length - 1, i + 1)]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy) || 1;
    const f = (i / (c.length - 1)) * (radii.length - 1);
    const j = Math.min(Math.floor(f), radii.length - 2);
    const r = radii[j] + (radii[j + 1] - radii[j]) * (f - j);
    left.push([x - (dy / long) * r, y + (dx / long) * r]);
    right.push([x + (dy / long) * r, y - (dx / long) * r]);
  });
  return [...left, ...right.reverse()];
}

/** The pixels whose middle lies inside `shape`. */
function cut(shape) {
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const xs = [];
    shape.forEach(([x0, y0], i) => {
      const [x1, y1] = shape[(i + 1) % shape.length];
      if (y0 <= y + 0.5 !== y1 <= y + 0.5) xs.push(x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0));
    });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x < Math.min(W, xs[i + 1] - 0.5); x++)
        mask[y * W + x] = 1;
  }
  return mask;
}

function canvas(ink) {
  const image = createImage(W, H);
  const put = (x, y, c) => {
    const [i, j] = [Math.round(x), Math.round(y)];
    if (i >= 0 && j >= 0 && i < W && j < H) image.data.set([...c, 255], (j * W + i) * 4);
  };
  const each = (mask, f) => mask.forEach((on, i) => on && f(i % W, Math.floor(i / W)));
  const line = (points, c, wide = 1) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
      const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
      for (let k = 0; k <= n; k++)
        for (let a = 0; a < wide; a++)
          for (let b = 0; b < wide; b++)
            put(
              x0 + ((x1 - x0) * k) / n + a - (wide >> 1),
              y0 + ((y1 - y0) * k) / n + b - (wide >> 1),
              c,
            );
    }
  };
  /** A shape in `base`, lit along its upper left and dark along its lower right by `deep` px. */
  const part = (shape, base, { lit, dark, deep = 3, edge = true } = {}) => {
    const mask = cut(shape);
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
    if (edge)
      each(mask, (x, y) => {
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) put(x + i, y + j, ink);
      });
    each(mask, (x, y) => {
      const shade = !on(x + deep - 1, y + deep) && dark;
      put(x, y, shade || (!on(x - deep + 1, y - deep) && lit) || base);
    });
    return mask;
  };
  return { image, put, line, part, each };
}

/** A wing from its `root` by the `elbow` to its finger `tips`, the skin between them scalloped. */
function wing(s, p, { root: from, elbow, tips }, [base, lit, bone]) {
  const edge = tips.flatMap((t, i) => {
    const n = tips[i + 1];
    if (!n) return [t];
    const mid = [(t[0] + n[0]) / 2, (t[1] + n[1]) / 2];
    return [t, mid.map((v, j) => v + (elbow[j] - v) * 0.2)];
  });
  const skin = s.part([from, elbow, ...edge], base);
  for (let i = 0; i + 1 < tips.length; i++) {
    const [a, b] = [tips[i], tips[i + 1]];
    const fold = cut([elbow, a, [(a[0] * 2 + b[0]) / 3, (a[1] * 2 + b[1]) / 3]]);
    s.each(fold, (x, y) => skin[y * W + x] && s.put(x, y, lit));
  }
  for (const t of tips) {
    s.line([elbow, t], p.ink, 3);
    s.line([elbow, t], bone);
  }
  const mid = [(from[0] + elbow[0]) / 2 + 2, (from[1] + elbow[1]) / 2];
  s.part(limb([from, mid, elbow], [4.5, 3, 2.4]), bone, { lit: p['dragon crest'] });
  const [x, y] = elbow;
  s.part([[x - 2, y], [x + 1, y - 7], [x + 3, y]], p['dragon horn']); // prettier-ignore
}

/** Its head, facing west, with the snout's tip at (x + 8, y + 32) and the neck behind the jaw. */
function head(s, p, x = 0, y = 0) {
  const at = (points) => points.map(([a, b]) => [a + x, b + y]);
  const horn = { dark: p['dragon belly dark'], deep: 2 };
  const [hide, hornBone] = [p.dragon, p['dragon horn']];
  s.part(at([[44, 20], [60, 8], [67, 9], [50, 24]]), hornBone, horn); // prettier-ignore
  s.part(at([[46, 26], [60, 20], [66, 22], [50, 30]]), hornBone, horn); // prettier-ignore
  const jaw = [[36, 33], [22, 38], [12, 39], [12, 42], [24, 44], [38, 41]]; // prettier-ignore
  s.part(at(jaw), hide, { dark: p['dragon dark'], deep: 2 });
  const skull = [[50, 24], [42, 15], [30, 16], [20, 24], [9, 28], [8, 34], [18, 36], [34, 36], [46, 36]]; // prettier-ignore
  s.part(smooth(at(skull)), hide, { lit: p['dragon light'], dark: p['dragon dark'] });
  for (const t of [13, 18, 23, 28])
    s.part(at([[t, 36], [t + 3, 36], [t + 1.5, 40]]), hornBone, { edge: false }); // prettier-ignore
  for (let i = 31; i <= 35; i++) for (let j = 23; j <= 26; j++) s.put(i + x, j + y, p.ink);
  for (const [i, j] of [
    [32, 24],
    [33, 25],
    [34, 24],
    [32, 25],
    [34, 25],
  ])
    // prettier-ignore
    s.put(i + x, j + y, p['dragon eye']);
  s.line(at([[28, 21], [36, 20]]), p['dragon dark'], 2); // prettier-ignore
  s.line(at([[11, 29], [12, 30]]), p.ink); // prettier-ignore
}

const wingDyes = (p) => ({
  near: [p['dragon wing'], p['dragon wing light'], p['dragon light']],
  far: [p['dragon wing dark'], p['dragon wing'], p['dragon dark']],
});

/** On the ground: head high, tail curled, the near wing half up. */
function standing(s, p) {
  const hide = p.dragon;
  const dark = p['dragon dark'];
  const round = { lit: p['dragon light'], dark };
  const { near, far } = wingDyes(p);
  wing(s, p, { root: [92, 70], elbow: [112, 22], tips: [[150, 8], [166, 34], [160, 58], [134, 74]] }, far); // prettier-ignore
  const tail = [[112, 96], [138, 104], [160, 98], [166, 82], [154, 74], [146, 82]]; // prettier-ignore
  s.part(limb(tail, [13, 10, 7, 5, 3.5, 2]), hide, round);
  s.part([[147, 78], [136, 76], [143, 84], [138, 92], [150, 87]], p['dragon crest']); // prettier-ignore
  [
    [124, 90],
    [133, 93],
    [142, 94],
    [151, 92],
    [159, 86],
  ].forEach(
    ([x, y], i) => // prettier-ignore
    s.part([[x - 3, y + 2], [x + 2, y - 6 + i * 0.6], [x + 4, y + 2]], dark), // prettier-ignore
  );
  s.part(limb([[72, 100], [70, 112], [72, 122]], [7, 5, 4]), dark); // prettier-ignore
  s.part(limb([[118, 98], [124, 112], [118, 122]], [9, 6, 4]), dark); // prettier-ignore
  const body = [[58, 78], [72, 64], [96, 62], [118, 74], [126, 92], [116, 110], [90, 116], [66, 108], [56, 94]]; // prettier-ignore
  s.part(smooth(body), hide, { ...round, deep: 4 });
  const belly = [[56, 84], [64, 82], [70, 96], [84, 110], [100, 114], [84, 117], [66, 109], [56, 96]]; // prettier-ignore
  const plates = p['dragon belly dark'];
  s.part(smooth(belly), p['dragon belly'], { dark: plates, deep: 2, edge: false });
  for (let k = 0; k < 5; k++)
    s.line([[57 + k * 6, 90 + k * 5.2], [66 + k * 5.5, 88 + k * 5]], plates); // prettier-ignore
  for (let i = 0; i < 7; i++) {
    const x = 68 + i * 8;
    const y = 66 - 7 * Math.sin(((i + 0.6) / 7) * Math.PI) + i * 1.9;
    s.part([[x - 3, y + 2], [x + 3, y - 7], [x + 5, y + 3]], dark); // prettier-ignore
  }
  s.part(limb([[70, 82], [52, 72], [44, 54], [48, 36], [40, 26]], [14, 11, 8.5, 7, 6.5]), hide, round); // prettier-ignore
  const throat = limb([[60, 90], [44, 76], [37, 58], [41, 40], [35, 32]], [5, 4.6, 3.8, 3, 2.4]); // prettier-ignore
  s.part(throat, p['dragon belly'], { edge: false });
  for (const [x, y] of [[64, 85], [52, 80], [44, 70], [39, 60], [39, 50], [41, 41]]) // prettier-ignore
    s.line([[x - 5, y + 2], [x + 3, y - 2]], plates); // prettier-ignore
  for (const [x, y] of [[60, 64], [54, 54], [55, 43], [54, 33]]) // prettier-ignore
    s.part([[x - 2, y + 3], [x + 7, y - 2], [x + 1, y - 4]], dark); // prettier-ignore
  head(s, p);
  s.part(limb([[80, 96], [74, 108], [78, 122]], [10, 7, 5]), hide, round); // prettier-ignore
  s.part(smooth([[70, 120], [82, 118], [86, 126], [66, 127]]), hide, { lit: round.lit, deep: 2 }); // prettier-ignore
  s.part(smooth([[96, 88], [114, 86], [122, 100], [112, 114], [98, 110]]), hide, round); // prettier-ignore
  s.part(limb([[110, 108], [104, 116], [106, 124]], [7, 5, 4.5]), hide, round); // prettier-ignore
  s.part(smooth([[94, 122], [108, 119], [114, 127], [90, 128]]), hide, { lit: round.lit, deep: 2 }); // prettier-ignore
  for (const x of [67, 72, 77, 91, 96, 101])
    s.part([[x - 1, 125], [x + 3, 125], [x - 2, 130]], p['dragon horn']); // prettier-ignore
  wing(s, p, { root: [88, 72], elbow: [72, 16], tips: [[104, 4], [128, 18], [134, 44], [120, 66], [100, 76]] }, near); // prettier-ignore
}

/** In the air: stretched out level, legs drawn up, wings raised or beating down. */
function flying(s, p, up) {
  const hide = p.dragon;
  const dark = p['dragon dark'];
  const round = { lit: p['dragon light'], dark };
  const { near, far } = wingDyes(p);
  const wings = up
    ? {
        far: { root: [96, 72], elbow: [100, 34], tips: [[122, 6], [146, 14], [154, 36], [132, 62]] }, // prettier-ignore
        near: { root: [84, 74], elbow: [74, 26], tips: [[90, 3], [116, 8], [130, 30], [122, 54], [106, 72]] }, // prettier-ignore
      }
    : {
        far: { root: [96, 74], elbow: [104, 54], tips: [[138, 42], [152, 58], [148, 74], [128, 80]] }, // prettier-ignore
        near: { root: [84, 80], elbow: [76, 108], tips: [[92, 133], [114, 130], [128, 116], [124, 100], [108, 88]] }, // prettier-ignore
      };
  wing(s, p, wings.far, far);
  const tail = [[108, 80], [130, 84], [148, 78], [162, 82], [172, 76]]; // prettier-ignore
  s.part(limb(tail, [11, 8, 5.5, 3.5, 1.5]), hide, round);
  s.part([[165, 80], [170, 68], [175, 74], [174, 84]], p['dragon crest']); // prettier-ignore
  for (const [x, y] of [[122, 75], [132, 76], [142, 73], [152, 73]]) // prettier-ignore
    s.part([[x - 3, y + 2], [x + 3, y - 5], [x + 4, y + 2]], dark); // prettier-ignore
  const body = [[54, 72], [72, 64], [96, 64], [116, 72], [120, 82], [104, 94], [80, 96], [60, 88]]; // prettier-ignore
  s.part(smooth(body), hide, { ...round, deep: 4 });
  const belly = [[56, 82], [66, 86], [84, 91], [104, 90], [96, 96], [78, 97], [60, 90]]; // prettier-ignore
  s.part(smooth(belly), p['dragon belly'], { dark: p['dragon belly dark'], deep: 2, edge: false });
  for (let i = 0; i < 6; i++) {
    const [x, y] = [66 + i * 8, 65 - 2 * Math.sin((i / 5) * Math.PI) + (i > 3 ? (i - 3) * 2 : 0)];
    s.part([[x - 3, y + 2], [x + 3, y - 6], [x + 5, y + 3]], dark); // prettier-ignore
  }
  s.part(limb([[66, 78], [54, 72], [46, 66], [38, 66]], [13, 9.5, 7.5, 6.5]), hide, round); // prettier-ignore
  s.part(limb([[60, 88], [48, 79], [36, 75]], [4, 3.4, 2]), p['dragon belly'], { edge: false }); // prettier-ignore
  head(s, p, -4, 42);
  for (const [x, y] of [
    [74, 90],
    [102, 88],
  ]) {
    // prettier-ignore
    s.part(limb([[x, y], [x + 8, y + 9], [x + 18, y + 7]], [7, 5, 3.4]), hide, round); // prettier-ignore
    for (const t of [0, 4]) s.part([[x + 17, y + 4 + t], [x + 24, y + 6 + t], [x + 17, y + 8 + t]], p['dragon horn']); // prettier-ignore
  }
  wing(s, p, wings.near, near);
}

const flip = ({ width, height, data }) => {
  const out = createImage(width, height);
  for (let i = 0; i < width * height; i++) {
    const to = i - (i % width) + (width - 1 - (i % width));
    out.data.set(data.subarray(i * 4, i * 4 + 4), to * 4);
  }
  return out;
};

export function dragonSprites(p = readPalette()) {
  const frames = {};
  const poses = [standing, (s) => flying(s, p, true), (s) => flying(s, p, false)];
  poses.forEach((draw, i) => {
    const s = canvas(p.ink);
    draw(s, p);
    frames[`animal.dragon.w.${i}`] = s.image;
    frames[`animal.dragon.e.${i}`] = flip(s.image);
  });
  return frames;
}

/** The head of the standing frame, `size` px square: the card's face. */
export function dragonFace(p = readPalette(), size = 66) {
  const from = dragonSprites(p)['animal.dragon.w.0'];
  const out = createImage(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at = (y * W + x + 2) * 4;
      out.data.set(from.data.subarray(at, at + 4), (y * size + x) * 4);
    }
  return out;
}

if (isMain(import.meta.url)) {
  const write = (dir, name, img) => {
    mkdirSync(path.join(root, dir), { recursive: true });
    writeFileSync(path.join(root, dir, `${name}.png`), encodePng(img));
  };
  const frames = dragonSprites();
  for (const [name, img] of Object.entries(frames)) write('art/src/sprites-great', name, img);
  for (const dir of ['art/src/ui', 'public/art/ui']) write(dir, 'dragon', dragonFace());
  console.log(`dragon: drew ${Object.keys(frames).length} frames and its face`);
}
