// A picture the size of the tile window (tile-window.ts), drawn on a canvas and laid over the map
// at its corner: the night's light and the day's shadows (8U Slice 7). It is laid in squares, and
// a square with nothing in it is not drawn, since blending an empty picture over the whole screen
// costs a phone as much as a full one. View state only.
import type Phaser from 'phaser';
import { TILE } from './frames.ts';
import type { Area } from './tile-window.ts';

/** Marks a tile of the window, counted from its corner, as holding part of the picture. */
export type Mark = (x: number, y: number) => void;

export class WindowPicture {
  private squares: { image: Phaser.GameObjects.Image; full: boolean }[] = [];
  private across = 0;
  private texture: Phaser.Textures.CanvasTexture | undefined;
  private readonly scene: Phaser.Scene;
  private readonly key: string;
  /** Picture pixels a tile. */
  private readonly scale: number;
  /** Tiles along one square's side: small for a picture with gaps, large for a full one. */
  private readonly side: number;
  private readonly dress: (image: Phaser.GameObjects.Image) => void;

  constructor(
    scene: Phaser.Scene,
    key: string,
    size: { scale: number; side: number },
    dress: (image: Phaser.GameObjects.Image) => void,
  ) {
    [this.scene, this.key, this.dress] = [scene, key, dress];
    [this.scale, this.side] = [size.scale, size.side];
  }

  /** Draws the window `area` afresh: `paint` gets a clear canvas whose corner is the window's. */
  draw(area: Area, paint: (g: CanvasRenderingContext2D, mark: Mark) => void): void {
    const [w, h] = [area.w * this.scale, area.h * this.scale];
    if (!w || !h) return;
    if (this.texture?.width !== w || this.texture.height !== h) this.cut(area, w, h);
    if (!this.texture) return;
    const g = this.texture.context;
    g.clearRect(0, 0, w, h);
    for (const square of this.squares) square.full = false;
    paint(g, (x, y) => {
      if (x < 0 || y < 0 || x >= area.w || y >= area.h) return;
      const at = Math.floor(y / this.side) * this.across + Math.floor(x / this.side);
      this.squares[at]!.full = true;
    });
    this.texture.refresh();
    this.squares.forEach(({ image }, k) =>
      image.setPosition(
        (area.x + (k % this.across) * this.side) * TILE,
        (area.y + Math.floor(k / this.across) * this.side) * TILE,
      ),
    );
  }

  /** Sets how the picture shows this frame. */
  look(on: boolean, alpha: number, tint?: number): void {
    for (const { image, full } of this.squares) {
      image.setVisible(on && full);
      if (!image.visible) continue;
      image.setAlpha(alpha);
      if (tint !== undefined) image.setTint(tint);
    }
  }

  /** Darkens the picture toward the view's edges: `at` gives a map px point's tint. Costs nothing
   * to blend, unlike a second picture over the first. */
  shade(at: (x: number, y: number) => number): void {
    for (const { image } of this.squares) {
      if (!image.visible) continue;
      const { x, y } = image;
      const [right, foot] = [x + image.displayWidth, y + image.displayHeight];
      image.setTint(at(x, y), at(right, y), at(x, foot), at(right, foot));
    }
  }

  private cut(area: Area, w: number, h: number): void {
    for (const { image } of this.squares) image.destroy();
    this.texture?.destroy();
    this.squares = [];
    this.texture = this.scene.textures.createCanvas(this.key, w, h) ?? undefined;
    if (!this.texture) return;
    this.across = Math.ceil(area.w / this.side);
    const side = this.side * this.scale;
    for (let y = 0; y < h; y += side)
      for (let x = 0; x < w; x += side) {
        const frame = `${x},${y}`;
        this.texture.add(frame, 0, x, y, Math.min(side, w - x), Math.min(side, h - y));
        const image = this.scene.add.image(0, 0, this.key, frame);
        image.setOrigin(0).setScale(TILE / this.scale);
        this.dress(image);
        this.squares.push({ image, full: false });
      }
  }
}
