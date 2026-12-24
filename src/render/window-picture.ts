// A picture the size of the tile window (tile-window.ts), drawn on a canvas and laid over the map
// at its corner: the night's light and the day's shadows (8U Slice 7). It is laid in squares, and
// a square with nothing in it is not made, since blending an empty picture over the whole screen
// costs a phone as much as a full one. View state only.
import type Phaser from 'phaser';
import { TILE } from './frames.ts';
import type { Area } from './tile-window.ts';

/** Marks a tile of the window, counted from its corner, as holding part of the picture. */
export type Mark = (x: number, y: number) => void;

export class WindowPicture {
  /** Pictures of its squares: the first `used` show it now, the rest wait to be used again. */
  private squares: Phaser.GameObjects.Image[] = [];
  private used = 0;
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
    if (this.texture?.width !== w || this.texture.height !== h) this.cut(w, h);
    if (!this.texture) return;
    const g = this.texture.context;
    g.clearRect(0, 0, w, h);
    const across = Math.ceil(area.w / this.side);
    const full = new Set<number>();
    paint(g, (x, y) => {
      if (x < 0 || y < 0 || x >= area.w || y >= area.h) return;
      full.add(Math.floor(y / this.side) * across + Math.floor(x / this.side));
    });
    this.texture.refresh();
    this.used = 0;
    for (const at of full) {
      const [x, y] = [(at % across) * this.side, Math.floor(at / across) * this.side];
      this.square(this.used, x, y).setPosition((area.x + x) * TILE, (area.y + y) * TILE);
      this.used += 1;
    }
    for (const spare of this.squares.slice(this.used)) spare.setVisible(false);
  }

  /** Sets how the picture shows this frame. */
  look(on: boolean, alpha: number, tint?: number): void {
    for (let k = 0; k < this.used; k += 1) {
      const image = this.squares[k]!.setVisible(on);
      if (!on) continue;
      image.setAlpha(alpha);
      if (tint !== undefined) image.setTint(tint);
    }
  }

  /** Darkens the picture toward the view's edges: `at` gives a map px point's tint. Costs nothing
   * to blend, unlike a second picture over the first. */
  shade(at: (x: number, y: number) => number): void {
    for (const image of this.squares) {
      if (!image.visible) continue;
      const { x, y } = image;
      const [right, foot] = [x + image.displayWidth, y + image.displayHeight];
      image.setTint(at(x, y), at(right, y), at(x, foot), at(right, foot));
    }
  }

  /** The `k`th square in use, showing the picture from window tile (x, y); made when first needed. */
  private square(k: number, x: number, y: number): Phaser.GameObjects.Image {
    const { texture, scale } = this;
    const frame = `${x},${y}`;
    if (!texture!.has(frame)) {
      const [fx, fy, side] = [x * scale, y * scale, this.side * scale];
      const { width, height } = texture!;
      texture!.add(frame, 0, fx, fy, Math.min(side, width - fx), Math.min(side, height - fy));
    }
    const kept = this.squares[k];
    if (kept) return kept.setFrame(frame);
    const image = this.scene.add.image(0, 0, this.key, frame);
    image.setOrigin(0).setScale(TILE / scale);
    this.dress(image);
    this.squares.push(image);
    return image;
  }

  /** A canvas of the window's size. */
  private cut(w: number, h: number): void {
    for (const image of this.squares) image.destroy();
    this.texture?.destroy();
    [this.squares, this.used] = [[], 0];
    this.texture = this.scene.textures.createCanvas(this.key, w, h) ?? undefined;
  }
}
