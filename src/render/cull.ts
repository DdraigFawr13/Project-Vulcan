// Leaves out pictures the camera cannot see (8U Slice 7). A village of 41 people holds thousands
// of small pictures (plants, goods, floors) over the whole valley, and Phaser sends every one to
// the screen each frame wherever it stands. This marks those outside the view as not for this
// camera just before each frame; whether a picture is shown at all stays with whoever made it.
// A name on the map goes too while it would print through the bar's own words, and nothing at all is
// drawn under the band at the foot, a quarter of a phone's screen that no one sees.
import Phaser from 'phaser';
import { TILE } from './frames.ts';
import { inSpan, underBar, viewOf } from './view.ts';

/** Map px kept past the view's edges, for pictures that sway or stand off their tile. */
const SPARE = TILE * 2;

type Drawn = Phaser.GameObjects.Image | Phaser.GameObjects.Text;

function mark(one: Drawn, cam: Phaser.Cameras.Scene2D.Camera, seen: boolean): void {
  if (seen) one.cameraFilter &= ~cam.id;
  else one.cameraFilter |= cam.id;
}

/** Screen px the page covers now: `bar` at the top, seen through, and `shut` at the foot, not. */
export interface Under {
  bar: number;
  shut: number;
}

/** Keeps every draw after it out of the view's foot. */
class FootCut extends Phaser.GameObjects.Extern {
  shut = 0;

  override renderWebGLStep(
    _renderer: Phaser.Renderer.WebGL.WebGLRenderer,
    _object: Phaser.GameObjects.GameObject,
    context: Phaser.Renderer.WebGL.DrawingContext,
  ): void {
    const { width, height } = this.scene.cameras.main;
    context.setScissorBox(0, 0, width, height - this.shut);
  }
}

export function cullEachFrame(scene: Phaser.Scene, under: () => Under): void {
  const cut = new FootCut(scene);
  scene.add.existing(cut.setDepth(-Infinity));
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, () => {
    const cam = scene.cameras.main;
    const { bar, shut } = under();
    cut.shut = shut;
    const { x, y, w, h } = viewOf(cam);
    const foot = y + h - shut / cam.zoom;
    const printsThrough = (one: Phaser.GameObjects.Text) =>
      underBar(one.getBounds().top, y, cam.zoom, bar);
    for (const one of scene.children.list) {
      if (one instanceof Phaser.GameObjects.Text && one.visible)
        mark(one, cam, !printsThrough(one));
      if (!(one instanceof Phaser.GameObjects.Image) || !one.visible) continue;
      // A turned picture reaches no further than its two sides laid end to end.
      const size = one.displayWidth + one.displayHeight;
      const seen =
        inSpan(one.x, size, x - SPARE, x + w + SPARE) &&
        inSpan(one.y, size, y - SPARE, foot + SPARE);
      mark(one, cam, seen);
    }
  });
}
