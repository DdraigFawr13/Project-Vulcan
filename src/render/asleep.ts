// People lying on the map: in a bed or on a laid bedroll only the head shows, on the pillow, with
// the rest of them under the blanket the piece's own art draws; on bare ground the whole body lies
// on its back, a sleeper's head to the west, the hurt's and the dead's to the east (blind playtest
// 2026-12-22, desktop F5). A picture choice only.
import type { WalkerView } from '../worker/index.ts';

/** Rows shown in a bed, from the crown to the chin, and how far over the tile's edge they start. */
const HEAD = 12;
const EDGE = -2;
/** The middle of the pillow across the bed, and of a body on the ground. */
const PILLOW = 16;
const GROUND = { x: 16, y: 18 };

/** How a lying person's picture sits on their tile, turned about the ground between their feet. */
export interface Lie {
  x: number;
  y: number;
  angle: 0 | 90 | -90;
  /** How many rows show from the crown; all of them if none. */
  rows?: number;
}

/** Where someone drawn `tall` px from crown to ground lies: in a `bed` whose pillow is north (`v`)
 * or west (`h`), else on the ground with their head to the `west` or `east`. */
export function lieAt(on: NonNullable<WalkerView['bed']> | 'west' | 'east', tall: number): Lie {
  if (on === 'v') return { x: PILLOW, y: EDGE + tall, angle: 0, rows: HEAD };
  if (on === 'h') return { x: EDGE + tall, y: PILLOW, angle: -90, rows: HEAD };
  const half = Math.round(tall / 2);
  return on === 'west'
    ? { x: GROUND.x + half, y: GROUND.y, angle: -90 }
    : { x: GROUND.x - half, y: GROUND.y, angle: 90 };
}
