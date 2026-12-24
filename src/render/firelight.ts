// Night and firelight (P3.6, redrawn in 8U Slice 7): the surface turns deep blue after dusk, and
// each fire and candlelit room is warm in it. The light is one picture multiplied over the window
// near the camera, in dithered steps two art pixels wide, so a room's light stays in its room and
// spills only from its doors (light-math.ts); a second, soft one adds an ember glow. Both are drawn
// again only when a fire, a wall or the window changes; dusk and dawn only move their strength.
// Open fires throw sparks. Pictures only: where and how far come from the snapshot.
import Phaser from 'phaser';
import type { ClockView, GoodsView } from '../worker/index.ts';
import { viewOf } from './view.ts';
import { TILE } from './frames.ts';
import {
  lightOn,
  nightOf,
  roomAround,
  boxRoom,
  roomInBox,
  stepped,
  TEXELS,
  type Light,
} from './light-math.ts';
import { edgeAt } from './skytint.ts';
import { noise, type Surface } from './surface.ts';
import type { Area } from './tile-window.ts';
import { WindowPicture } from './window-picture.ts';

// Over the people (8) and falling snow, under the green's labels (9) and the bars (9.5).
const SHADE_DEPTH = 8.5;
const GLOW_DEPTH = 8.6;
/** The night's colour, and full firelight's, both multiplied over the map. */
const NIGHT = [88, 96, 140] as const;
const WARM = [255, 188, 114] as const;
const EMBER = '#ff7a20';
/** The ember glow's strength at night and by day, its size on the picture, and its shimmer. */
const GLOW = { night: 0.2, day: 0.2, texels: 4, shimmer: 0.12 };
/** A hearth's least reach in tiles, a candle's, and how far past its warmth an open fire shows. */
const HEARTH = { reach: 6.5, strength: 0.95 };
const CANDLE = { reach: 3.8, strength: 0.72 };
const OPEN = { reach: 1.5, strength: 1 };
const BANKED = 0.4;
/** How dark the view's edges go at night. */
const CORNERS = 0.4;
/** Sparks over an open fire at night: how many, how high in map px, and how long each lives. */
const SPARKS = { count: 16, rise: 64, life: 1700 };

export class Firelight {
  private fires: GoodsView['fires'] = [];
  private lit: GoodsView['lit'] = [];
  private burning: Light[] = [];
  private open: { x: number; y: number }[] = [];
  private night = 0;
  private area: Area = { x: 0, y: 0, w: 0, h: 0 };
  private z = 0;
  private near = true;
  private key = '';
  private view = '';
  private readonly shade: WindowPicture;
  private readonly glow: WindowPicture;
  private sparks: Phaser.GameObjects.Graphics | undefined;
  private readonly scene: Phaser.Scene;
  private readonly surface: Surface;

  constructor(game: Phaser.Game, scene: Phaser.Scene, surface: Surface) {
    [this.scene, this.surface] = [scene, surface];
    this.shade = new WindowPicture(scene, 'firelight.shade', { scale: TEXELS, side: 4 }, (image) =>
      image.setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(SHADE_DEPTH),
    );
    this.glow = new WindowPicture(
      scene,
      'firelight.glow',
      { scale: GLOW.texels, side: 2 },
      (image) => {
        image.setBlendMode(Phaser.BlendModes.ADD).setDepth(GLOW_DEPTH);
        image.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      },
    );
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.sparks = scene.add.graphics().setDepth(GLOW_DEPTH);
        scene.events.on(Phaser.Scenes.Events.UPDATE, (time: number) => this.update(time));
        scene.events.on(Phaser.Scenes.Events.PRE_RENDER, () => this.closeIn());
      }),
    );
  }

  set(fires: GoodsView['fires'], lit: GoodsView['lit'], clock: ClockView): void {
    [this.fires, this.lit, this.night] = [fires, lit, nightOf(clock)];
  }

  /** The light of a house on fire (housefire.ts), as lights in the open. */
  setBurning(lights: Light[]): void {
    this.burning = lights;
  }

  setLevel(z: number): void {
    this.z = z;
  }

  place(area: Area): void {
    this.area = area;
  }

  show(on: boolean): void {
    this.near = on;
  }

  /** Each frame: draws the light again if anything it depends on changed, then sets its strength. */
  private update(time: number): void {
    // Night is an above-ground sky: below there is nothing to draw, nor on the overview.
    const on = this.z === 0 && this.near && this.surface.ready;
    const any = this.fires.length + this.lit.length + this.burning.length > 0;
    if (on && (this.night > 0 || any)) this.draw();
    const shimmer = 1 + GLOW.shimmer * Math.sin(time / 230) * Math.sin(time / 97);
    const glow = GLOW.day + (GLOW.night - GLOW.day) * this.night;
    this.shade.look(on && this.night > 0, this.night);
    this.glow.look(on && any, glow * shimmer);
    this.drawSparks(on && this.night > 0, time);
  }

  /** The night closes in at the view's corners, round a point a little above its middle. */
  private closeIn(): void {
    if (this.z !== 0 || !this.near || this.night <= 0) return;
    const { x, y, w: width, h: height } = viewOf(this.scene.cameras.main);
    const view = `${x} ${y} ${width} ${height} ${this.key}`;
    if (view === this.view) return;
    this.view = view;
    this.shade.shade((px, py) => {
      const dark = edgeAt((px - x) / width, (py - y) / height);
      const v = Math.round(255 * (1 - CORNERS * dark));
      return (v << 16) | (v << 8) | v;
    });
  }

  private draw(): void {
    const { area, surface } = this;
    const key = JSON.stringify([area, surface.version, this.fires, this.lit, this.burning]);
    if (key === this.key) return;
    this.key = key;
    const { grid } = surface;
    const lights = this.lights();
    this.open = lights.filter((l) => !l.room && !this.burning.includes(l));
    const lit = [...lightOn(lights, grid)].map(
      ([i, texels]) =>
        [(i % grid.width) - area.x, Math.floor(i / grid.width) - area.y, texels] as const,
    );
    this.shade.draw(area, (g, mark) => {
      for (let i = 0; i < area.w * area.h; i += 1) mark(i % area.w, Math.floor(i / area.w));
      g.fillStyle = `rgb(${NIGHT.join()})`;
      g.fillRect(0, 0, area.w * TEXELS, area.h * TEXELS);
      const data = g.createImageData(TEXELS, TEXELS);
      for (const [x, y, texels] of lit) {
        texels.forEach((light, k) => {
          const v = stepped(light, k % TEXELS, Math.floor(k / TEXELS));
          for (let c = 0; c < 3; c += 1)
            data.data[k * 4 + c] = NIGHT[c]! + (WARM[c]! - NIGHT[c]!) * v;
          data.data[k * 4 + 3] = 255;
        });
        g.putImageData(data, x * TEXELS, y * TEXELS);
      }
    });
    const { texels: size } = GLOW;
    const each = TEXELS / size;
    this.glow.draw(area, (g, mark) => {
      g.fillStyle = EMBER;
      for (const [x, y, texels] of lit) {
        mark(x, y);
        for (let k = 0; k < size * size; k += 1) {
          const [cx, cy] = [k % size, Math.floor(k / size)];
          g.globalAlpha = Math.min(1, texels[(cy + 0.5) * each * TEXELS + (cx + 0.5) * each]!);
          g.fillRect(x * size + cx, y * size + cy, 1, 1);
        }
      }
      g.globalAlpha = 1;
    });
  }

  /** Every fire, candlelit room and burning house as a light. */
  private lights(): Light[] {
    const { grid } = this.surface;
    const fires = this.fires.map((f): Light => {
      const room = roomAround(grid, f.x, f.y);
      const strength = (room ? HEARTH : OPEN).strength * (f.banked ? BANKED : 1);
      const reach = room ? Math.max(HEARTH.reach, f.radius) : f.radius * OPEN.reach;
      return { x: f.x + 0.5, y: f.y + 0.5, reach, strength, room };
    });
    const candles = this.lit.map((box): Light => {
      const room = roomInBox(grid, box) ?? boxRoom(grid, box);
      const reach = Math.max(CANDLE.reach, Math.hypot(box.w, box.h) * 0.75);
      const { strength } = CANDLE;
      return { x: box.x + box.w / 2, y: box.y + box.h / 2, reach, strength, room };
    });
    return [...fires, ...candles, ...this.burning];
  }

  /** Sparks rising off each fire in the open. */
  private drawSparks(on: boolean, time: number): void {
    const g = this.sparks?.clear();
    if (!g || !on) return;
    for (const f of this.open)
      for (let i = 0; i < SPARKS.count; i += 1) {
        const at = time / SPARKS.life + noise(i, f.x);
        const age = at % 1;
        const turn = Math.floor(at);
        const x = (noise(i, turn) - 0.5) * 26 + Math.sin(age * 6 + i) * 4;
        g.fillStyle(i % 3 ? 0xff5a14 : 0xfff0b0, this.night * (1 - age * age));
        const size = i % 4 ? 2 : 3.5;
        g.fillRect(
          f.x * TILE + x,
          f.y * TILE - age * SPARKS.rise * (0.5 + noise(turn, i)),
          size,
          size,
        );
      }
  }
}
