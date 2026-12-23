// Leaves out pictures the camera cannot see (8U Slice 7). A village of 41 people holds thousands
// of small pictures (plants, goods, floors) over the whole valley, and Phaser sends every one to
// the screen each frame wherever it stands. This marks those outside the view as not for this
// camera just before each frame; whether a picture is shown at all stays with whoever made it.
import Phaser from 'phaser';
import { TILE } from './frames.ts';

/** Map px kept past the view's edges, for pictures that sway or stand off their tile. */
const SPARE = TILE * 2;

/** Whether a picture `size` px across at `at` can touch the span from `from` to `to`; its origin
 * may lie anywhere in it. */
const inSpan = (at: number, size: number, from: number, to: number): boolean =>
  at + size >= from && at - size <= to;

export function cullEachFrame(scene: Phaser.Scene): void {
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, () => {
    const cam = scene.cameras.main;
    const [halfW, halfH] = [cam.width / cam.zoom / 2 + SPARE, cam.height / cam.zoom / 2 + SPARE];
    const [x, y] = [cam.scrollX + cam.width / 2, cam.scrollY + cam.height / 2];
    for (const one of scene.children.list) {
      if (!(one instanceof Phaser.GameObjects.Image) || !one.visible) continue;
      // A turned picture reaches no further than its two sides laid end to end.
      const size = one.displayWidth + one.displayHeight;
      const seen =
        inSpan(one.x, size, x - halfW, x + halfW) && inSpan(one.y, size, y - halfH, y + halfH);
      if (seen) one.cameraFilter &= ~cam.id;
      else one.cameraFilter |= cam.id;
    }
  });
}
