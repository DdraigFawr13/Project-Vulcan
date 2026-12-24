// A person on the map, seen from any side (8U Slice 8, docs/MAP_PEOPLE.md): the band's own dress and
// head on legs and arms that move (limbs.ts), a coat hanging open over the dress. West is the east
// side's mirror, so it is not drawn here.
import { BACK, SHUT } from './backheads.ts';
import { coatParts, type CoatLook } from './coat.ts';
import type { Placing } from './cover.ts';
import { markParts } from './facemarks.ts';
import { HEADS } from './heads.ts';
import { armsOf, legsOf, trunkHurts } from './limbs.ts';
import { breadthOf, feetOf, headOf, heightOf, isChild, type Look } from './look.ts';
import { dyesOf, mix, worn, type Rows } from './parts.ts';
import { paint, SHEET, type Laid, type Picture } from './picture.ts';
import { SIDE } from './sideheads.ts';
import { dressParts, hemOf } from './mapdress.ts';

/** A hurt that shows: blood until it is bound, then the bandage. `part` is the content's id. */
export interface Wound {
  part: string;
  shows: 'blood' | 'bandage';
}

/** How someone is seen: which way they face, the walk's step (0 to 3; none standing), their coat, and
 * whether they lie: `down` hurt, `dead` and grey, `asleep` on the ground, or in a `bed`, where a
 * head is as big as the pillow whoever it is. The lying shut their eyes and sleepers take their hats
 * off. From the side, at work: how far forward the near `arm` is in degrees, how far they `lean`, and
 * whether they `kneel`; `hug` holds a load in both arms. Seen from far off, a pale `rim` lifts them
 * off ground of their own colour. */
export interface Stance {
  facing: 's' | 'n' | 'e';
  step?: number | undefined;
  coat?: CoatLook | undefined;
  lying?: 'down' | 'dead' | 'asleep' | 'bed' | undefined;
  arm?: number | undefined;
  lean?: number | undefined;
  kneel?: boolean | undefined;
  hug?: boolean | undefined;
  wounds?: readonly Wound[] | undefined;
  rim?: boolean | undefined;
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
/** How far kneeling brings a body down, and how far a hem may spread on the ground. */
const KNEEL = { down: 16.9, spread: 4 };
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
  const low = (feet - hemOf(l) + KNEEL.spread) * (kid ? CHILD.short : 1);
  const drop = v.kneel ? Math.min(KNEEL.down, low) : v.step === 1 || v.step === 3 ? -1.4 : 0;
  const lean = v.lean ?? 0;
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
    body: at(wide, tall, 30, feet, lean, drop),
    head: at(big, big, 30, 38, lean * 1.3, neck + drop),
  };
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
  const mark = markParts(l, v.facing).map(([path, dye, , flat]) => ({ path, dye, at, flat }));
  return [...parts, ...(v.lying ? laid(SHUT, l, at) : []), ...mark];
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
    linen: '#f4ead2',
    blood: '#a5260f',
  };
}

/** Draws `look` as they stand. */
export function stand(look: Look, v: Stance): Stood {
  const sleeps = v.lying === 'asleep' || v.lying === 'bed';
  const l = sleeps ? { ...look, hat: 'none' } : look;
  const at = framesOf(l, v);
  const coat = v.coat && coatParts(v.coat, l, v.facing, at.body);
  const [arms, legs, hurts] = [armsOf(l, v, at.body), legsOf(l, v, at.legs), trunkHurts(v, at)];
  const parts: Laid[] = [
    ...legs.legs,
    ...arms.far,
    ...(fallsBehind(l, v) ? [{ path: BEHIND, dye: 'hair', at: at.head }] : []),
    ...dressParts(l, v.facing, at.body),
    ...(coat?.parts ?? []),
    ...legs.hurts,
    ...hurts.body,
    ...arms.near,
    ...head(l, v, at.head),
    ...hurts.head,
    ...arms.over,
  ];
  const shadow = v.lying ? undefined : Math.min(1.25, heightOf(l) + 0.1);
  const { x, y, sx, sy } = at.body;
  return {
    ...paint(parts, { ...dyes(l), ...coat?.dyes }, shadow, {
      dead: v.lying === 'dead',
      rim: v.rim && v.lying !== 'bed',
    }),
    hand: { x: x + sx * arms.hand.x, y: y + sy * arms.hand.y },
  };
}
