// Unseen surface (6W Slice 6, V-213): land nobody has seen draws faded, like an unfinished map.
// Its ground and water tiles draw at `FADE` over a sheet of the page colour laid under the
// surface, so the lie of the land shows (river, grass, rock, snow) and nothing on it (the worker
// sends no features or prints there). Below ground unknown rock stays black (V-030).
import type Phaser from 'phaser';
import { TILE } from './frames.ts';

/** How much of an unseen tile's own picture shows over the page. */
export const FADE = 0.33;

/** The page colour token (docs/UI_STYLE.md), read from CSS, as `#rrggbb`. */
export const pageHex = (): string =>
  getComputedStyle(document.documentElement).getPropertyValue('--map-page').trim() || '#ded0b0';

/** The ground's dark, round the map and under the levels below. */
const DARK = 0x1c1a17;
/** How far the dark runs past the map's edges, map px; further than the camera can look. */
const RIM = 4000;

/** The page colour under the surface's tiles, shown with them on the surface only. The canvas is
 * cleared to it each frame, so it costs no drawing (index.ts); the dark is what is laid: as a rim
 * round the map on the surface, over everything elsewhere. */
export class Backdrop {
  private readonly rim: Phaser.GameObjects.Rectangle[];
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.rim = [0, 1, 2, 3].map(() =>
      scene.add.rectangle(0, 0, 1, 1, DARK).setOrigin(0).setDepth(-1),
    );
    this.show(false);
  }

  setMapSize(width: number, height: number): void {
    const [w, h] = [width * TILE, height * TILE];
    const sides = [
      [-RIM, -RIM, w + 2 * RIM, RIM],
      [-RIM, h, w + 2 * RIM, RIM],
      [-RIM, 0, RIM, h],
      [w, 0, RIM, h],
    ] as const;
    sides.forEach(([x, y, across, down], k) =>
      this.rim[k]!.setPosition(x, y).setScale(across, down),
    );
  }

  show(on: boolean): void {
    for (const side of this.rim) side.setVisible(on);
    this.scene.cameras.main.setBackgroundColor(on ? 'rgba(0,0,0,0)' : DARK);
  }
}
