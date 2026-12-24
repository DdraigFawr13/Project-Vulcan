// What the camera shows this frame, and what stands in it (8U Slice 7). No Phaser at run time.
import type Phaser from 'phaser';

/** Whether a picture `size` px across at `at` can touch the span from `from` to `to`; its origin
 * may lie anywhere in it. */
export const inSpan = (at: number, size: number, from: number, to: number): boolean =>
  at + size >= from && at - size <= to;

type Lens = Pick<
  Phaser.Cameras.Scene2D.Camera,
  'width' | 'height' | 'zoom' | 'scrollX' | 'scrollY'
>;

/** What the camera will show this frame, in map px; its own `worldView` is still the last frame's
 * until it draws. */
export function viewOf(cam: Lens): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  const [w, h] = [cam.width / cam.zoom, cam.height / cam.zoom];
  return {
    x: cam.scrollX + (cam.width - w) / 2,
    y: cam.scrollY + (cam.height - h) / 2,
    w,
    h,
  };
}

/** Whether something whose top is at map px `top` starts under a bar `bar` screen px deep, in a view
 * from map px `y` at `zoom`. */
export const underBar = (top: number, y: number, zoom: number, bar: number): boolean =>
  (top - y) * zoom < bar;
