// The day's light on the surface (8U Slice 7): the sun stands to the north-west, so walls, trees
// and people throw shadows to the south-east, violet on the ground and blue on snow, and the sky
// tints the view (skytint.ts). Falling snow crosses it while the weather says so (snowfall.ts).
// Pictures only; the hour, the weather and what stands come from the snapshot.
import Phaser from 'phaser';
import type { ClockView, WeatherView } from '../worker/index.ts';
import { TILE } from './frames.ts';
import { TALL } from './spot.ts';
import { DOOR, nightOf, WALL } from './light-math.ts';
import { SkyTint } from './skytint.ts';
import { Snowfall } from './snowfall.ts';
import type { Surface } from './surface.ts';
import type { Area } from './tile-window.ts';
import { type Mark, WindowPicture } from './window-picture.ts';

// Shadows lie over the ground, floors and what lies on them, under walls (7) and people (8).
const SHADOW_DEPTH = 6.6;
const FOOT_DEPTH = 7.7;
/** Shadow picture pixels a tile, and how far a wall's shadow runs east (half that south). */
const TEXELS = 16;
const WALL_RUN = 10;
const TREE_RUN = 23;
const SHADOW = { ground: 0x231040, snow: 0x2a3a80, alpha: 0.4, snowAlpha: 0.34, foot: 0.34 };
export class DayShade {
  private night = 0;
  private falling = 0;
  private daylight = 0;
  private z = 0;
  private near = true;
  private key = '';
  private readonly shadows: WindowPicture;
  private sky: SkyTint | undefined;
  private snow: Snowfall | undefined;
  private readonly feet: Phaser.GameObjects.Image[] = [];
  private readonly scene: Phaser.Scene;
  private readonly surface: Surface;
  private readonly standing: () => { x: number; y: number; tall?: number }[];

  constructor(
    game: Phaser.Game,
    scene: Phaser.Scene,
    surface: Surface,
    standing: () => { x: number; y: number; tall?: number }[],
  ) {
    [this.scene, this.surface, this.standing] = [scene, surface, standing];
    this.shadows = new WindowPicture(
      scene,
      'dayshade.shadows',
      { scale: TEXELS, side: 2 },
      (image) => image.setDepth(SHADOW_DEPTH),
    );
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.make();
        scene.events.on(Phaser.Scenes.Events.UPDATE, () => this.update());
        scene.events.on(Phaser.Scenes.Events.PRE_RENDER, () => this.cover());
      }),
    );
  }

  set(clock: ClockView, weather: WeatherView): void {
    this.night = nightOf(clock);
    this.falling = weather.falling ?? 0;
  }

  setLevel(z: number): void {
    this.z = z;
  }

  show(on: boolean): void {
    this.near = on;
  }

  place(): void {}

  private make(): void {
    const { scene } = this;
    this.sky = new SkyTint(scene);
    scene.textures.addCanvas('shade.foot', footPicture());
    this.snow = new Snowfall(scene);
  }

  /** What is laid over the view, once the camera has moved for this frame. */
  private cover(): void {
    this.sky?.update(this.surface.snowy ? 'snow' : 'ground', this.daylight);
    const on = this.z === 0 && this.near && this.surface.ready;
    this.snow?.update(on ? this.falling : 0, this.scene.time.now);
  }

  private update(): void {
    this.surface.update();
    const on = this.z === 0 && this.near && this.surface.ready;
    const day = on ? 1 - this.night : 0;
    const { snowy } = this.surface;
    if (day > 0) this.drawShadows();
    const [tint, alpha] = snowy ? [SHADOW.snow, SHADOW.snowAlpha] : [SHADOW.ground, SHADOW.alpha];
    this.shadows.look(day > 0, day * alpha, tint);
    this.drawFeet(day * SHADOW.foot);
    this.daylight = day;
  }

  private drawFeet(alpha: number): void {
    const spots = alpha > 0 ? this.standing() : [];
    while (this.feet.length < spots.length)
      this.feet.push(
        this.scene.add
          .image(0, 0, 'shade.foot')
          .setOrigin(0.18, 0.2)
          .setTint(SHADOW.ground)
          .setDepth(FOOT_DEPTH),
      );
    this.feet.forEach((foot, k) => {
      const at = spots[k];
      foot.setVisible(!!at).setAlpha(alpha);
      // As long as they are tall.
      if (at) foot.setPosition(at.x, at.y + TILE * 0.42).setScale((at.tall ?? TALL) / TALL);
    });
  }

  private drawShadows(): void {
    const { area, version } = this.surface;
    const key = JSON.stringify([area, version]);
    if (key === this.key) return;
    this.key = key;
    this.shadows.draw(area, (g, mark) => this.paint(g, area, mark));
  }

  /** Every wall and tree in the window, smeared away from the sun in one flat white. */
  private paint(g: CanvasRenderingContext2D, area: Area, mark: Mark): void {
    const { surface } = this;
    const { grid } = surface;
    const tree = treePicture();
    const walls: [number, number, number, number][] = [];
    const joins = (x: number, y: number) => {
      const kind = grid.at(y * grid.width + x);
      return kind === WALL || kind === DOOR;
    };
    for (let y = Math.max(0, area.y); y < Math.min(area.y + area.h, grid.height); y += 1)
      for (let x = Math.max(0, area.x); x < Math.min(area.x + area.w, grid.width); x += 1) {
        const [px, py] = [(x - area.x) * TEXELS, (y - area.y) * TEXELS];
        const tall = surface.treeAt(y * grid.width + x);
        if (tall) g.drawImage(tree, px, py);
        if (!tall && !joins(x, y)) continue;
        for (let k = 0; k < 6; k += 1) mark(x - area.x + (k % 3), y - area.y + Math.floor(k / 3));
        if (!joins(x, y)) continue;
        const [north, south] = [joins(x, y - 1), joins(x, y + 1)];
        const [west, east] = [joins(x - 1, y), joins(x + 1, y)];
        // The band through the tile's middle, as the wall's art lies.
        const [left, right] = [west ? 0 : 5, east ? 16 : 11];
        const [top, foot] = [north ? 0 : 6, south ? 16 : 12];
        walls.push([px + left, py + 6, right - left, 6], [px + 5, py + top, 6, foot - top]);
      }
    g.fillStyle = '#fff';
    for (let k = 1; k <= WALL_RUN; k += 1)
      for (const [x, y, w, h] of walls) g.fillRect(x + k, y + Math.round(k / 2) + 1, w, h);
  }
}

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  return [canvas, canvas.getContext('2d')!];
}

/** Hard-edged ovals along a slope, for a tree's or a person's shadow. */
function smear(g: CanvasRenderingContext2D, run: number, at: (k: number) => number[]): void {
  g.fillStyle = '#fff';
  for (let k = 0; k < run; k += 1) {
    const [x, y, rx, ry] = at(k) as [number, number, number, number];
    for (let dy = -Math.ceil(ry); dy <= ry; dy += 1) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)));
      g.fillRect(Math.round(x) - half, Math.round(y) + dy, half * 2, 1);
    }
  }
}

let treeCanvas: HTMLCanvasElement | undefined;
/** A tree's shadow: its trunk's, then its crown's further off. */
function treePicture(): HTMLCanvasElement {
  if (treeCanvas) return treeCanvas;
  const [canvas, g] = canvasOf(TEXELS * 3, TEXELS * 2);
  smear(g, TREE_RUN, (k) => [8 + k, 12 + k * 0.45, k < 8 ? 2 : 6.5, k < 8 ? 1.5 : 4.5]);
  return (treeCanvas = canvas);
}

/** A person's shadow: feet, then a body leaning away. */
function footPicture(): HTMLCanvasElement {
  const [canvas, g] = canvasOf(40, 20);
  smear(g, 20, (k) => [8 + k, 4 + k * 0.45, k < 5 ? 5 : 6, 3]);
  return canvas;
}
