// Seen at work (V-194): the numbers of the drawn work motions, as approved on the mock-up
// (https://claude.ai/artifact/QD7htqM6kKxKHNiDKtukx1). Positions are in map
// px, facing east; west is the mirror. A picture
// choice only: what the person does comes from the worker (`WalkerView.act`).

export type Motion = 'swing' | 'dig' | 'crouch' | 'stir' | 'bench';

/** One beat of a motion: seconds a stroke takes (real time, the same at every game speed,
 * Morgan's Q5 A), where in the stroke the bits fly, and for the tool motions its three angles in
 * degrees (0 points east, -90 up): at rest, at the top of the lift and at the strike. */
export interface Beat {
  period: number;
  strikes: readonly number[];
  angles?: { rest: number; top: number; hit: number };
}

export const BEATS: Readonly<Record<Motion, Beat>> = {
  swing: { period: 1.0, strikes: [0.66], angles: { rest: 20, top: -150, hit: 30 } },
  dig: { period: 1.2, strikes: [0.66], angles: { rest: 40, top: -110, hit: 70 } },
  crouch: { period: 1.6, strikes: [0.5] },
  stir: { period: 1.4, strikes: [0.05, 0.5] },
  bench: { period: 0.6, strikes: [0.5] },
};

/** The held tool's longest side, in map px (V-413). */
export const TOOL_SIZE = 20;
/** The angle a tool is held at on the way to work, and at work that does not swing it; and how far
 * forward the arm that holds it on the way is. */
export const CARRY = { angle: -60, still: -35, arm: 34 } as const;
/** Past this angle the lifted tool passes behind the head. */
export const BEHIND = -95;

const ease = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

/** The tool's angle at phase `p` (0 to 1) of a stroke: a slow lift, a fast strike, a short rest
 * on the work, then back. */
export function swingAngle(p: number, a: { rest: number; top: number; hit: number }): number {
  if (p < 0.55) return a.rest + (a.top - a.rest) * ease(p / 0.55);
  if (p < 0.66) return a.top + (a.hit - a.top) * ((p - 0.55) / 0.11);
  if (p < 0.8) return a.hit;
  return a.hit + (a.rest - a.hit) * ease((p - 0.8) / 0.2);
}

/** How someone is at phase `p` of a motion, seen from the side: how far forward the near arm is, in
 * degrees, how far they lean (in the units of folk/stand.ts), whether they kneel, and the angle of
 * the tool in their hand. */
export interface Pose {
  arm: number;
  lean: number;
  kneel?: true;
  angle: number;
}

/** Arms and leans go in steps, as each way someone is seen is a picture of its own. */
const ARM = 10;
const LEAN = 1.5;
const step = (n: number, by: number): number => Math.round(n / by) * by || 0;

export function poseAt(motion: Motion, p: number): Pose {
  const a = BEATS[motion].angles;
  const wave = Math.sin(p * 2 * Math.PI);
  const early = p < 0.5;
  const pose = (arm: number, lean: number, angle: number = CARRY.still): Pose => ({
    ...{ arm: step(arm, ARM), lean: step(lean, LEAN), angle },
  });
  if (a) {
    // The arm goes with the tool, over the head at the top; the body leans back on the lift and
    // forward on the strike.
    const angle = swingAngle(p, a);
    return pose(Math.min(150, 70 - angle * 0.55), p < 0.55 ? -1.5 : p < 0.8 ? 3 : 0, angle);
  }
  if (motion === 'crouch') return { ...pose(early ? 62 : 42, early ? 0 : 1.5), kneel: true };
  if (motion === 'stir') return pose(66 + wave * 12, wave * 1.5);
  return pose(early ? 78 : 58, 0);
}

/** Whether a stroke's phase passed `mark` going from `a` to `b` (wrapping at 1). */
export const crossed = (a: number, b: number, mark: number): boolean =>
  a <= b ? a < mark && b >= mark : b >= mark || a < mark;

/** Where bits leave the work, facing east, from the ground between the feet of someone `tall` px
 * high whose hand is at `hand`: the struck spot for a tool, the ground before the feet for a
 * crouch, the bench or pot before the chest otherwise. */
export function strikeAt(
  motion: Motion,
  hand: { x: number; y: number },
  tall: number,
): { x: number; y: number; up: number } {
  const a = BEATS[motion].angles;
  if (a) {
    const r = (a.hit * Math.PI) / 180;
    return { x: hand.x + Math.cos(r) * TOOL_SIZE, y: hand.y + Math.sin(r) * TOOL_SIZE, up: 40 };
  }
  if (motion === 'crouch') return { x: 12, y: -4, up: 15 };
  if (motion === 'stir') return { x: 12, y: -0.54 * tall, up: 10 };
  return { x: 14, y: -0.38 * tall, up: 20 };
}

/** A tool icon's grip and head (sprite pixels of its frame): the opaque box, the lowest point of
 * the handle, and the angle from it to the middle of the top third, where the head is. Worked out
 * from the icon's pixels, so a new tool's art needs no entry here. */
export interface Grip {
  box: { x: number; y: number; w: number; h: number };
  grip: { x: number; y: number };
  head: number;
}

export function gripOf(
  opaque: (x: number, y: number) => boolean,
  w: number,
  h: number,
): Grip | undefined {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (opaque(x, y)) {
        xs.push(x);
        ys.push(y);
      }
  if (!xs.length) return undefined;
  const [x0, x1] = [Math.min(...xs), Math.max(...xs) + 1];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys) + 1];
  const bottom = y1 - 1;
  const low = xs.filter((_, i) => ys[i] === bottom);
  // A handle straight down (a pick) is held at its middle; a slanted one at its lower end.
  const upright = low.length > 0 && Math.max(...low) - Math.min(...low) <= 3 && x1 - x0 > 20;
  const gx = upright ? (Math.min(...low) + Math.max(...low)) / 2 : Math.min(...low);
  const top = ys.map((y, i) => (y <= y0 + 0.3 * (y1 - y0) ? i : -1)).filter((i) => i >= 0);
  const hx = top.reduce((n, i) => n + xs[i]!, 0) / top.length;
  const hy = top.reduce((n, i) => n + ys[i]!, 0) / top.length;
  return {
    box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
    grip: { x: gx + 0.5, y: y1 },
    head: (Math.atan2(hy - bottom, hx - gx) * 180) / Math.PI,
  };
}
