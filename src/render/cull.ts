// Leaves out pictures the camera cannot see (8U Slice 7). A village of 41 people holds thousands
// of small pictures (plants, goods, floors) over the whole valley, and Phaser sends every one to
// the screen each frame wherever it stands. This marks those outside the view as not for this
// camera just before each frame; whether a picture is shown at all stays with whoever made it.
import Phaser from 'phaser';
import { TILE } from './frames.ts';
import { inSpan, viewOf } from './view.ts';

/** Map px kept past the view's edges, for pictures that sway or stand off their tile. */
const SPARE = TILE * 2;

export function cullEachFrame(scene: Phaser.Scene): void {
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, () => {
    const cam = scene.cameras.main;
    const { x, y, w, h } = viewOf(cam);
    for (const one of scene.children.list) {
      if (!(one instanceof Phaser.GameObjects.Image) || !one.visible) continue;
      // A turned picture reaches no further than its two sides laid end to end.
      const size = one.displayWidth + one.displayHeight;
      const seen =
        inSpan(one.x, size, x - SPARE, x + w + SPARE) &&
        inSpan(one.y, size, y - SPARE, y + h + SPARE);
      if (seen) one.cameraFilter &= ~cam.id;
      else one.cameraFilter |= cam.id;
    }
  });
}
