// A person standing or walking on the map, seen from any side (8U Slice 8, docs/MAP_PEOPLE.md): the
// band's own dress and head on legs and arms that move, a coat hanging open over the dress. West is
// the east side's mirror, so it is not drawn here.
import { BACK, SHUT } from './backheads.ts';
import { coatParts, type CoatLook } from './coat.ts';
import type { Placing } from './cover.ts';
import { HEADS } from './heads.ts';
import { breadthOf, feetOf, headOf, heightOf, isChild, type Look } from './look.ts';
import { dyesOf, mix, worn, type Rows } from './parts.ts';
import { paint, SHEET, type Laid, type Picture } from './picture.ts';
import { SIDE } from './sideheads.ts';
import { dressParts } from './mapdress.ts';

/** How someone is seen: which way they face, the walk's step (0 to 3; none standing), their coat, and
 * whether they lie: `down` hurt or dead, `asleep` on the ground, or in a `bed`, where a head is as
 * big as the pillow whoever it is. The lying shut their eyes and sleepers take their hats off. */
export interface Stance {
  facing: 's' | 'n' | 'e';
  step?: number | undefined;
  coat?: CoatLook | undefined;
  lying?: 'down' | 'asleep' | 'bed' | undefined;
}

/** The picture, and where the hand that holds a tool is on its sheet. */
export interface Stood extends Picture {
  hand: { x: number; y: number };
}

/** Map px a unit of the 60 by 90 box: a grown human is 40 px tall. */
const UNIT = 0.47;
/** And a unit of the head of anyone in a bed. */
const PILLOW = 0.37;
/** A child's body is short and slight under a big round head. */
const CHILD = { short: 0.74, slight: 0.86, head: 1.24 };
const NIGHT = '#1c1218';

/** Where the three parts of a person that move apart lie: legs on the ground, the body over them
 * and the head on it. */
interface Frames {
  legs: Placing;
  body: Placing;
  head: Placing;
}

function framesOf(l: Look, v: Stance): Frames {
  const [feet, kid] = [feetOf(l), isChild(l)];
  const skull = headOf(l) * (kid ? CHILD.head : 1);
  const k = v.lying === 'bed' ? PILLOW / skull : UNIT * heightOf(l);
  // Between two strides the body rides a little higher.
  const bob = v.step === 1 || v.step === 3 ? -1.4 : 0;
  const wide = k * breadthOf(l) * (kid ? CHILD.slight : 1);
  const tall = k * (kid ? CHILD.short : 1);
  const at = (sx: number, sy: number, u: number, v: number, x: number, y: number): Placing => ({
    ...{ sx, sy },
    x: SHEET.x + k * x - sx * u,
    y: SHEET.y + k * y - sy * v,
  });
  const big = k * skull;
  // The neck, over the feet by the body's own height.
  const neck = (38 - feet) * (kid ? CHILD.short : 1);
  return {
    legs: at(wide, tall, 30, feet, 0, 0),
    body: at(wide, tall, 30, feet, 0, bob),
    head: at(big, big, 30, 38, 0, neck + bob),
  };
}

/** A straight limb `2 w` broad. */
export function limb(x0: number, y0: number, x1: number, y1: number, w: number): string {
  const long = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [nx, ny] = [(-(y1 - y0) / long) * w, ((x1 - x0) / long) * w];
  const p = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  return `M${p(x0 + nx, y0 + ny)}L${p(x1 + nx, y1 + ny)}L${p(x1 - nx, y1 - ny)}L${p(x0 - nx, y0 - ny)}Z`;
}

export const round = (x: number, y: number, r: number): string =>
  `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Each step of the walk from the side: how far each foot is ahead, then how far each is lifted. */
const STRIDES = [
  [10, -10, 0, 3],
  [2, -3, 0, 7],
  [-10, 10, 3, 0],
  [-3, 2, 7, 0],
] as const;
/** And towards us or away: how far each foot is lifted. */
const LIFTS = [
  [6, 0],
  [1, 0],
  [0, 6],
  [0, 1],
] as const;

function legs(l: Look, v: Stance, at: Placing): Laid[] {
  const bare = l.race === 'halfling' || l.race === 'goblin' || isChild(l);
  const [feet, w] = [feetOf(l), l.race === 'dwarf' ? 5 : 4.2];
  const [cloth, foot] = [bare ? 'skin' : 'pants', bare ? 'skin' : 'boot'];
  const one = (x: number, ahead: number, lift: number, dim = ''): Laid[] => {
    const [fx, fy] = [x + ahead, feet - lift];
    const shoe =
      v.facing === 'e'
        ? `M${fx - w - 0.6} ${fy - 8}h${2 * w + 1}l4 4v4h${-(2 * w + 5)}Z`
        : `M${fx - w - 1.4} ${fy - 8}h${2 * w + 2.8}v8h${-(2 * w + 2.8)}Z`;
    return [
      { path: limb(x, 68, fx, fy - 7, w), dye: cloth + dim, at, limb: true },
      { path: shoe, dye: foot + dim, at, limb: true },
    ];
  };
  if (v.facing !== 'e') {
    const [a, b] = v.step === undefined ? [0, 0] : LIFTS[v.step]!;
    return [...one(24, 0, a), ...one(36, 0, b)];
  }
  const [near, far, up, farUp] = v.step === undefined ? [1.5, -1.5, 0, 0] : STRIDES[v.step]!;
  return [...one(30, far, farUp, 'Far'), ...one(30, near, up)];
}

/** How far each arm swings forward at each step, in degrees; the other goes back as far. */
const SWING = [-26, 0, 26, 0] as const;

/** An arm seen from the side, `deg` forward of hanging. */
function sideArm(l: Look, at: Placing, x: number, deg: number, sleeve: string, dim = '') {
  const dwarf = l.race === 'dwarf';
  const [top, long, w] = dwarf ? [44, 17, 5] : [41, 20.5, 4.4];
  const turn = (deg * Math.PI) / 180;
  // A broad body stretches the box sideways; the arm keeps its length.
  const hand = { x: x + (Math.sin(turn) * long * at.sy) / at.sx, y: top + Math.cos(turn) * long };
  const cuff = [x + (hand.x - x) * 0.8, top + (hand.y - top) * 0.8] as const;
  const parts: Laid[] = [
    { path: limb(x, top - 1, ...cuff, w) + round(x, top, w), dye: sleeve + dim, at, limb: true },
    { path: round(hand.x, hand.y, 3.7), dye: 'skin' + dim, at, limb: true },
  ];
  return { parts, hand };
}

/** Both arms seen from before or behind. */
function hanging(l: Look, v: Stance, at: Placing, sleeve: string) {
  const dwarf = l.race === 'dwarf';
  const [top, out] = [dwarf ? 45 : 42, dwarf ? 18 : l.female ? 13 : 14.5];
  const swing = v.step === undefined ? 0 : [3, 0, -3, 0][v.step]!;
  const parts = [-1, 1].flatMap((m): Laid[] => {
    const x = 30 + m * out;
    const [hx, hy] = [x + m * 3.5, 62 + m * swing];
    return [
      {
        path: limb(x, top, hx, hy - 3, 4.4) + round(x, top, 4.4),
        dye: sleeve,
        ...{ at, limb: true },
      },
      { path: round(hx, hy, 3.7), dye: 'skin', at, limb: true },
    ];
  });
  return { parts, hand: { x: 30 + out + 3.5, y: 62 + swing } };
}

/** The arm behind the body, the ones before it, and the hand that holds a tool. */
function armsOf(l: Look, v: Stance, at: Placing) {
  const sleeve = v.coat && v.coat.art !== 'cloak' ? 'coat' : 'cloth';
  if (v.facing !== 'e') {
    const { parts, hand } = hanging(l, v, at, sleeve);
    // A cloak seen from behind covers both arms.
    return { far: [], near: v.coat?.art === 'cloak' && v.facing === 'n' ? [] : parts, hand };
  }
  const swing = v.step === undefined ? undefined : SWING[v.step]!;
  const near = sideArm(l, at, 29, swing ?? 6, sleeve);
  const far = sideArm(l, at, 33, -(swing ?? 0), sleeve, 'Far');
  return { far: far.parts, near: near.parts, hand: near.hand };
}

const laid = (rows: Rows, l: Look, at: Placing): Laid[] =>
  worn(rows, l).map(([path, dye, , flat]) => ({ path, dye, at, flat }));

const EYES = new Set(['dark', 'elfEye', 'halflingEye']);

/** The head from this side, and long hair that falls behind the shoulders. */
function head(l: Look, v: Stance, at: Placing): Laid[] {
  const rows = v.facing === 's' ? HEADS : v.facing === 'e' ? SIDE : BACK;
  // Cheeks are one lost pixel at this size.
  const parts = laid(rows[l.race], l, at).filter((p) => p.dye !== 'rosy');
  for (const p of parts) p.eye = !!p.flat && EYES.has(p.dye);
  return v.lying ? [...parts, ...laid(SHUT, l, at)] : parts;
}

const fallsBehind = (l: Look, v: Stance): boolean =>
  v.facing === 's' && (l.race === 'elf' || (l.race === 'human' && l.hair === 'long'));
const BEHIND = 'M15 18C10 30 12 42 16 49L44 49C48 42 50 30 45 18Z';

/** The band's dyes, and the far limbs' in shade. */
function dyes(l: Look): Record<string, string> {
  const own: Record<string, string> = { ...dyesOf(l), pants: '#4a3a34' };
  return {
    ...own,
    clothFar: mix(l.cloth, NIGHT, 0.35),
    skinFar: mix(l.skin, NIGHT, 0.3),
    pantsFar: '#33272a',
    bootFar: '#261b1c',
  };
}

/** Draws `look` as they stand. */
export function stand(look: Look, v: Stance): Stood {
  const l = v.lying && v.lying !== 'down' ? { ...look, hat: 'none' } : look;
  const at = framesOf(l, v);
  const coat = v.coat && coatParts(v.coat, l, v.facing, at.body);
  const arms = armsOf(l, v, at.body);
  const parts: Laid[] = [
    ...legs(l, v, at.legs),
    ...arms.far,
    ...(fallsBehind(l, v) ? [{ path: BEHIND, dye: 'hair', at: at.head }] : []),
    ...dressParts(l, v.facing, at.body),
    ...(coat?.parts ?? []),
    ...arms.near,
    ...head(l, v, at.head),
  ];
  const shadow = v.lying ? undefined : Math.min(1.25, heightOf(l) + 0.1);
  const { x, y, sx, sy } = at.body;
  return {
    ...paint(parts, { ...dyes(l), ...coat?.dyes }, shadow),
    hand: { x: x + sx * arms.hand.x, y: y + sy * arms.hand.y },
  };
}
