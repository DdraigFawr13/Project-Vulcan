// Falling snow over the view (8U Slice 7): a few hundred small flecks that keep their size on
// screen and their place over the map as it pans. Small flecks and not a screen-wide picture,
// which costs far more to blend. The strength comes from the weather's words in the snapshot.
import Phaser from 'phaser';
import { viewOf } from './view.ts';
import { noise } from './surface.ts';

const SNOW_DEPTH = 8.45;
/** By strength (1 snow, 2 a blizzard): screen px a second east and south, how many flecks a
 * hundred px square, and whether they trail. */
const FALLS = [
  { x: -18, y: 55, thick: 0.05, trail: false },
  { x: -230, y: 150, thick: 0.06, trail: true },
] as const;
const MOST = 600;
/** Fleck looks, cut close, since the clear part of a picture costs as much to draw as the rest:
 * small and large, then the same two trailing. */
const LOOKS = [
  { size: 2, long: 1 },
  { size: 3, long: 1 },
  { size: 2, long: 4 },
  { size: 3, long: 4 },
] as const;
const CELL = 16;
/** A fleck's place in the fall (0 to 1 across and down), its pace, and whether it is large. */
const FLECKS = Array.from({ length: MOST }, (_, k) => ({
  x: noise(k, 1),
  y: noise(k, 2),
  pace: 0.8 + noise(k, 6) * 0.4,
  large: noise(k, 5) > 0.75,
}));

export class Snowfall {
  private readonly flecks: Phaser.GameObjects.Blitter;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const texture = scene.textures.addCanvas('snowfall', fleckPicture())!;
    LOOKS.forEach(({ size, long }, k) =>
      texture.add(k, 0, k * CELL, 0, size + (long - 1) * 2, size + long - 1),
    );
    this.flecks = scene.add.blitter(0, 0, 'snowfall', 0).setDepth(SNOW_DEPTH);
  }

  /** Each frame: `strength` 0 for none. */
  update(strength: number, time: number): void {
    const { flecks } = this;
    const fall = this.calm ? undefined : FALLS[strength - 1];
    flecks.setVisible(!!fall);
    if (!fall) return;
    const cam = this.scene.cameras.main;
    const [w, h] = [cam.width + CELL * 2, cam.height + CELL * 2];
    const count = Math.min(MOST, Math.round((w * h * fall.thick) / 100));
    const { x: left, y: top } = viewOf(cam);
    flecks.setPosition(left, top).setScale(1 / cam.zoom);
    while (flecks.children.list.length < count) {
      const k = flecks.children.list.length;
      flecks.create(0, 0, 0).setAlpha(0.6 + noise(k, 3) * 0.4);
    }
    const east = (time / 1000) * fall.x - cam.scrollX * cam.zoom;
    const south = (time / 1000) * fall.y - cam.scrollY * cam.zoom;
    const looks = LOOKS.map((_, k) => flecks.texture.get(k)).slice(fall.trail ? 2 : 0);
    (flecks.children.list as Phaser.GameObjects.Bob[]).forEach((bob, k) => {
      bob.visible = k < count;
      if (!bob.visible) return;
      const fleck = FLECKS[k]!;
      bob.setFrame(looks[fleck.large ? 1 : 0]!);
      bob.x = wrap(fleck.x * w + east * fleck.pace, w) - CELL;
      bob.y = wrap(fleck.y * h + south * fleck.pace, h) - CELL;
    });
  }
}

const wrap = (at: number, size: number) => Math.round(((at % size) + size) % size);

function fleckPicture(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [LOOKS.length * CELL, CELL];
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff';
  LOOKS.forEach(({ size, long }, k) => {
    for (let j = 0; j < long; j += 1) g.fillRect(k * CELL + (long - 1 - j) * 2, j, size, size);
  });
  return canvas;
}
