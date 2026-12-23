// The arms and legs of someone on the map (8U Slice 8, docs/MAP_PEOPLE.md): they step, swing, follow
// the tool at work, hug a load and kneel; and the blood or the bandage on a hurt one.
import type { Placing } from './cover.ts';
import { feetOf, isChild, type Look } from './look.ts';
import type { Laid } from './picture.ts';
import type { Stance, Wound } from './stand.ts';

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

/** Someone's hurt on this limb, if any: the picture's near and far side, or its left and right. */
const hurtOn = (v: Stance, part: string): Wound | undefined =>
  v.wounds?.find((w) => w.part === part);

/** A bandage, or the blood alone until there is one: a piece of something, and a smaller piece. */
const bound = (w: Wound, cloth: string, blood: string, at: Placing): Laid[] => [
  ...(w.shows === 'bandage' ? [{ path: cloth, dye: 'linen', at, flat: true }] : []),
  { path: blood, dye: 'blood', at, flat: true },
];

/** The foot, from ahead or behind and from the side. */
const shoeOf = (facing: Stance['facing'], x: number, y: number, w: number): string =>
  facing === 'e'
    ? `M${x - w - 0.6} ${y - 8}h${2 * w + 1}l4 4v4h${-(2 * w + 5)}Z`
    : `M${x - w - 1.4} ${y - 8}h${2 * w + 2.8}v8h${-(2 * w + 2.8)}Z`;

/** Both legs and the hurts on them, which show below the hem. */
export function legsOf(l: Look, v: Stance, at: Placing): { legs: Laid[]; hurts: Laid[] } {
  const bare = l.race === 'halfling' || l.race === 'goblin' || isChild(l);
  const [feet, w] = [feetOf(l), l.race === 'dwarf' ? 5 : 4.2];
  const [cloth, foot] = [bare ? 'skin' : 'pants', bare ? 'skin' : 'boot'];
  const hurts: Laid[] = [];
  const one = (part: string, x: number, ahead: number, lift: number, dim = ''): Laid[] => {
    const [fx, fy] = [x + ahead, feet - lift];
    // The far leg's is behind the near one.
    const hurt = dim ? undefined : hurtOn(v, part);
    if (hurt)
      hurts.push(
        ...bound(hurt, `M${fx - 5.5} ${fy - 13}h11v6h-11Z`, `M${fx - 2} ${fy - 12}h5v4h-5Z`, at),
      );
    return [
      { path: limb(x, 68, fx, fy - 7, w), dye: cloth + dim, at, limb: true },
      { path: shoeOf(v.facing, fx, fy, w), dye: foot + dim, at, limb: true },
    ];
  };
  if (v.kneel) {
    one('right-leg', 40, 0, 0);
    const shin = `M20 74C22 70 40 70 46 76L46 ${feet}L17 ${feet}L17 80Z`;
    const legs = [
      { path: shin, dye: cloth, at, limb: true },
      { path: `M12 ${feet - 7}h9v7h-9Z`, dye: foot, at, limb: true },
    ];
    return { legs, hurts };
  }
  if (v.facing !== 'e') {
    const [a, b] = v.step === undefined ? [0, 0] : LIFTS[v.step]!;
    const [left, right] = sidesOf(v, 'leg');
    return { legs: [...one(left, 24, 0, a), ...one(right, 36, 0, b)], hurts };
  }
  const [near, far, up, farUp] = v.step === undefined ? [1.5, -1.5, 0, 0] : STRIDES[v.step]!;
  return {
    legs: [...one('left-leg', 30, far, farUp, 'Far'), ...one('right-leg', 30, near, up)],
    hurts,
  };
}

/** Whose limb is on the picture's left and right: theirs on our left is the right one, unless
 * their back is to us. */
const sidesOf = (v: Stance, limb: 'arm' | 'leg'): [string, string] =>
  v.facing === 'n' ? [`left-${limb}`, `right-${limb}`] : [`right-${limb}`, `left-${limb}`];

/** How far each arm swings forward at each step, in degrees; the other goes back as far. */
const SWING = [-26, 0, 26, 0] as const;
/** Both arms round a load, seen from the side. */
const HUG = { near: 62, far: 58 };
/** Past this an arm is drawn over the head. */
const RAISED = 95;

/** An arm from its shoulder to its hand, and the hurt on it. */
function arm(
  v: Stance,
  part: string,
  at: Placing,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  look: { w: number; sleeve: string; dim?: string },
): Laid[] {
  const { w, sleeve, dim = '' } = look;
  const along = (t: number): [number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  const hurt = hurtOn(v, part);
  return [
    {
      path: limb(x0, y0 - 1, ...along(0.8), w) + round(x0, y0, w),
      dye: sleeve + dim,
      at,
      limb: true,
    },
    { path: round(x1, y1, 3.7), dye: 'skin' + dim, at, limb: true },
    ...(hurt
      ? bound(
          hurt,
          limb(...along(0.3), ...along(0.65), w + 0.6),
          limb(...along(0.38), ...along(0.58), 2.2),
          at,
        )
      : []),
  ];
}

/** An arm seen from the side, `deg` forward of hanging. */
function sideArm(
  l: Look,
  v: Stance,
  at: Placing,
  deg: number,
  { x, part, sleeve, dim = '' }: { x: number; part: string; sleeve: string; dim?: string },
) {
  const [top, long, w] = l.race === 'dwarf' ? [44, 17, 5] : [41, 20.5, 4.4];
  const turn = (deg * Math.PI) / 180;
  // A broad body stretches the box sideways; the arm keeps its length.
  const hand = { x: x + (Math.sin(turn) * long * at.sy) / at.sx, y: top + Math.cos(turn) * long };
  return { parts: arm(v, part, at, [x, top, hand.x, hand.y], { w, sleeve, dim }), hand };
}

/** Both arms seen from before or behind: hanging, or round a load before them. */
function openArms(l: Look, v: Stance, at: Placing, sleeve: string) {
  const dwarf = l.race === 'dwarf';
  const [top, out] = [dwarf ? 45 : 42, dwarf ? 18 : l.female ? 13 : 14.5];
  const swing = v.step === undefined ? 0 : [3, 0, -3, 0][v.step]!;
  const hug = v.hug && v.facing === 's';
  const sides = sidesOf(v, 'arm');
  const parts = [-1, 1].flatMap((m, i) => {
    const x = 30 + m * out;
    const hand = hug ? ([30 + m * 8.5, 61] as const) : ([x + m * 3.5, 62 + m * swing] as const);
    return arm(v, sides[i]!, at, [x, top, ...hand], { w: 4.4, sleeve });
  });
  return { parts, hand: { x: 30 + out + 3.5, y: 62 + swing } };
}

/** How far forward the near and the far arm are, seen from the side. */
function reach(v: Stance): { near: number; far: number } {
  if (v.hug) return HUG;
  if (v.arm !== undefined) return { near: v.arm, far: v.arm * 0.75 + 10 };
  if (v.step === undefined) return { near: 6, far: 0 };
  return { near: SWING[v.step]!, far: -SWING[v.step]! };
}

/** The arm behind the body, the ones before it, the one over the head, and the hand that holds a
 * tool. */
export function armsOf(l: Look, v: Stance, at: Placing) {
  const sleeve = v.coat && v.coat.art !== 'cloak' ? 'coat' : 'cloth';
  if (v.facing !== 'e') {
    const { parts, hand } = openArms(l, v, at, sleeve);
    // A cloak seen from behind covers both arms.
    const covered = v.coat?.art === 'cloak' && v.facing === 'n';
    return { far: [], near: covered ? [] : parts, over: [], hand };
  }
  const to = reach(v);
  const near = sideArm(l, v, at, to.near, { x: 29, part: 'right-arm', sleeve });
  const far = sideArm(l, v, at, to.far, { x: 33, part: 'left-arm', sleeve, dim: 'Far' });
  const raised = to.near > RAISED;
  return {
    far: far.parts,
    near: raised ? [] : near.parts,
    over: raised ? near.parts : [],
    hand: near.hand,
  };
}

/** The hurts on their body and head, over their clothes: in a frame of each. */
export function trunkHurts(v: Stance, at: { body: Placing; head: Placing }) {
  const [body, head] = [hurtOn(v, 'body'), hurtOn(v, 'head')];
  // From the side the blood is ahead of the arm.
  const [round, blood] =
    v.facing === 'e'
      ? ['M18 47h23v7h-23Z', 'M34 47h6v5h-6Z']
      : ['M14 47h32v7h-32Z', 'M22 47h6v5h-6Z'];
  return {
    body: body ? bound(body, round, blood, at.body) : [],
    head: head ? bound(head, 'M15 9h30v6.5h-30Z', 'M32 9h6v5h-6Z', at.head) : [],
  };
}
