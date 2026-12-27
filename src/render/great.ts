// Beasts far bigger than a tile (P8 Slice 9): their sheet, the part of the picture that is body (a
// tap on it finds them), how tall they stand and how high they fly, in map px.
import { TILE } from './frames.ts';
import { GREAT } from './sheets.ts';

/** Milliseconds one that flies takes to rise or land. */
const RISE = 500;

export type Box = { x: number; y: number; w: number; h: number };
/** A drawn animal: its kind, the corner of its tile now in map px, how far it has risen (0 to 1),
 * and the tile it was last sent on. */
export interface Placed {
  view: { kind: string; x: number; y: number; moving: boolean };
  x: number;
  y: number;
  up: number;
}

export interface GreatBeast {
  sheet: string;
  body: readonly [number, number];
  tall: number;
  high: number;
}

const BEASTS: Readonly<Record<string, GreatBeast>> = {
  dragon: { sheet: GREAT, body: [164, 128], tall: 96, high: 56 },
};

export const greatOf = (kind: string): GreatBeast | undefined => BEASTS[kind];

/** Where it is seen, in map px: its tile, or the body of a great beast, standing by its feet. */
export function boxOf(s: Placed): Box {
  const great = greatOf(s.view.kind);
  if (!great) return { x: s.x, y: s.y, w: TILE, h: TILE };
  const [w, h] = great.body;
  return { x: s.x + (TILE - w) / 2, y: s.y + TILE - h - s.up * great.high, w, h };
}

/** How far it has risen `delta` ms on. It stays up as long as the world has it flying, so a pause
 * in the air holds it there, and comes down only once its drawn way has ended too. */
export function risen(s: Placed, gliding: boolean, delta: number): number {
  const off = s.view.moving || gliding;
  return Math.min(1, Math.max(0, s.up + (off ? delta : -delta) / RISE));
}

/** The one of `drawn` a tap on tile (x, y) finds: a small one under a great beast before it. */
export function tapped<T extends Placed>(drawn: readonly T[], x: number, y: number): T | undefined {
  const under = (s: T): boolean => {
    if (s.view.x === x && s.view.y === y) return true;
    const box = boxOf(s);
    const inside = (at: number, from: number, long: number) =>
      at >= Math.floor(from / TILE + 0.5) && at < Math.floor((from + long) / TILE + 0.5);
    return inside(x, box.x, box.w) && inside(y, box.y, box.h);
  };
  return drawn.find((s) => !greatOf(s.view.kind) && under(s)) ?? drawn.find(under);
}
