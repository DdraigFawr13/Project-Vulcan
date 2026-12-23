// People asleep on the map (blind playtest 2026-12-22, desktop F5): in a bed or on a laid bedroll
// only the head shows, on the pillow, with the rest of them under the blanket the piece's own art
// draws; on bare ground the whole body lies on its back, head to the west (the hurt and the dead
// lie head to the east). Made from the standing frame of whoever it is, so every race and age, and
// any later drawing of them, sleeps without art of its own. A picture choice only.
import type Phaser from 'phaser';
import type { WalkerView } from '../worker/index.ts';

const FRAME = 32;
/** Rows of the standing frame shown: down to the chin in a bed; on the ground to the ankles,
 * leaving out the shadow drawn under standing feet. */
const HEAD = 12;
const BODY = 27;
/** Where the middle of the shown part lies on the tile, in pixels: the pillow of `furn.bed.v` and
 * of the laid bedroll (north), the pillow of `furn.bed.h` (west), or the tile's middle. */
const PILLOW = { v: { x: 16, y: 8 }, h: { x: 8, y: 16 } };
const GROUND = { x: 16, y: 17 };

/** How a sleeper's picture sits in their sprite's container. */
export interface SleepPose {
  /** The picture's middle, in the container's own pixels. */
  x: number;
  y: number;
  angle: 0 | -90;
  scale: number;
  /** How many rows of the frame show, from the top of the head. */
  rows: number;
}

/** The pose for a sleeper whose container is drawn `scale` times a tile with its corner at `lift`
 * from the tile's. A head on a pillow is drawn at the bed's own size, whatever the race. */
export function sleepPose(
  bed: WalkerView['bed'],
  scale: number,
  lift: { x: number; y: number },
): SleepPose {
  const rows = bed ? HEAD : BODY;
  const at = bed ? PILLOW[bed] : GROUND;
  const own = bed ? 1 / scale : 1;
  const angle = bed === 'v' ? 0 : -90;
  // The shown rows' middle is above the frame's middle, or west of it once turned.
  const off = ((FRAME - rows) / 2) * own;
  return {
    x: (at.x - lift.x) / scale + (angle ? off : 0),
    y: (at.y - lift.y) / scale + (angle ? 0 : off),
    angle,
    scale: own,
    rows,
  };
}

/** Lays a person's stacked images (body, clothes, hair) down in `pose`. */
export function layAsleep(images: readonly Phaser.GameObjects.Image[], pose: SleepPose): void {
  for (const img of images)
    img
      .setOrigin(0.5)
      .setPosition(pose.x, pose.y)
      .setAngle(pose.angle)
      .setScale(pose.scale)
      .setCrop(0, 0, FRAME, pose.rows);
}
