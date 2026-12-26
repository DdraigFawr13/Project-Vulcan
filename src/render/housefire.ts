// A house on fire (8U Slice 7): flames along its walls that start at one spot, small, spread both
// ways round and grow with the fire's heat, then sink again, with smoke and sparks on the wind. The
// middle is left clear, so the house and who is in it still show. Redrawn a few times a second in
// chunky pixels on a small canvas. Pictures only: which house burns, and how hot, come from the
// snapshot (`goods.burning`).
import Phaser from 'phaser';
import type { GoodsView } from '../worker/index.ts';
import { TILE } from './frames.ts';
import type { Light } from './light-math.ts';
import { noise } from './surface.ts';

type Fire = GoodsView['burning'][number];

// Over the night (8.5) and its glow, which would dull them.
const DEPTH = 8.75;
/** Map px a flame's pixel is wide, and milliseconds a drawing of the flames stays. */
const PIXEL = 3;
const FRAME_MS = 110;
/** Canvas room round the house for smoke and sparks, in pixels: up, right, left and below. */
const ROOM = { up: 90, right: 62, side: 12, below: 6 };
/** A flame's height and width at full heat, and the gap between two, in pixels. */
const FLAME = { low: 11, high: 19, wide: 10, gap: 3 };
const BANDS = [
  [1, '#d8481c'],
  [0.72, '#f58a2c'],
  [0.42, '#ffc957'],
  [0.18, '#fff3c4'],
] as const;
const LIGHT = { reach: 10, strength: 1.15 };

interface Shown {
  fire: Fire;
  texture: Phaser.Textures.CanvasTexture;
  image: Phaser.GameObjects.Image;
}

/** The light each burning house gives, in a few steps so it is not drawn afresh each minute. */
export const lightsOf = (fires: readonly Fire[]): Light[] =>
  fires.map((f) => {
    const heat = Math.ceil(f.heat * 6) / 6;
    return {
      ...{ x: f.x + f.w / 2, y: f.y + f.h / 2 },
      ...{ reach: LIGHT.reach * (0.35 + 0.65 * heat), strength: LIGHT.strength * heat },
    };
  });

/** Where flames stand along a house's walls, in pixels from its corner: from the spot the fire
 * took, the nearest first, both ways round. */
function flameSpots(w: number, h: number): { x: number; y: number }[] {
  const round: { x: number; y: number }[] = [];
  const { gap } = FLAME;
  const inset = 3;
  for (let x = inset; x < w - inset; x += gap) round.push({ x, y: inset + 2 });
  for (let y = inset + gap; y < h - inset; y += gap) round.push({ x: w - inset, y });
  for (let x = w - inset; x > inset; x -= gap) round.push({ x, y: h - 1 });
  for (let y = h - inset; y > inset + gap; y -= gap) round.push({ x: inset, y });
  const start = Math.floor((w * 0.6) / gap);
  const n = round.length;
  const away = (k: number) => Math.min((k - start + n) % n, (start - k + n) % n);
  return round
    .map((spot, k) => ({ spot, far: away(k) }))
    .sort((a, b) => a.far - b.far)
    .map(({ spot }) => spot);
}

export class HouseFire {
  private fires: readonly Fire[] = [];
  private readonly shown = new Map<string, Shown>();
  private z = 0;
  private near = true;
  private drawn = -1;
  private readonly scene: Phaser.Scene;

  constructor(game: Phaser.Game, scene: Phaser.Scene) {
    this.scene = scene;
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () =>
        scene.events.on(Phaser.Scenes.Events.UPDATE, (time: number) => this.update(time)),
      ),
    );
  }

  set(fires: readonly Fire[]): void {
    this.fires = fires;
  }

  setLevel(z: number): void {
    this.z = z;
  }

  place(): void {}

  show(on: boolean): void {
    this.near = on;
  }

  private update(time: number): void {
    if (!this.fires.length && !this.shown.size) return;
    const on = this.z === 0 && this.near;
    const keys = new Set(this.fires.map(keyOf));
    for (const [key, s] of this.shown) {
      s.image.setVisible(on);
      if (keys.has(key)) continue;
      s.image.destroy();
      s.texture.destroy();
      this.shown.delete(key);
    }
    const frame = Math.floor(time / FRAME_MS);
    if (!on || frame === this.drawn) return;
    this.drawn = frame;
    for (const fire of this.fires) {
      const s = this.shown.get(keyOf(fire)) ?? this.make(fire);
      if (!s) continue;
      burn(s.texture.context, fire, frame);
      s.texture.refresh();
    }
  }

  private make(fire: Fire): Shown | undefined {
    const key = keyOf(fire);
    const [w, h] = sizeOf(fire);
    const { up, right, side, below } = ROOM;
    const texture = this.scene.textures.createCanvas(key, w + side + right, h + up + below);
    if (!texture) return undefined;
    const image = this.scene.add
      .image(fire.x * TILE - side * PIXEL, fire.y * TILE - up * PIXEL, key)
      .setOrigin(0)
      .setScale(PIXEL)
      .setDepth(DEPTH);
    const shown = { fire, texture, image };
    this.shown.set(key, shown);
    return shown;
  }
}

const keyOf = (f: Fire): string => `housefire.${f.x},${f.y},${f.w},${f.h}`;
const sizeOf = (f: Fire): [number, number] => [
  Math.round((f.w * TILE) / PIXEL),
  Math.round((f.h * TILE) / PIXEL),
];

/** One drawing of the smoke, the flames and the sparks. */
function burn(g: CanvasRenderingContext2D, fire: Fire, frame: number): void {
  const [w, h] = sizeOf(fire);
  const { heat } = fire;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.translate(ROOM.side, ROOM.up);
  // A rick or a woodpile is a few pixels wide: smoke by its width, up to a house's.
  const puffs = Math.min(90, w * 2) * heat;
  for (let i = 0; i < puffs; i += 1) smoke(g, w, i, frame);
  const spots = flameSpots(w, h);
  const lit = Math.max(3, Math.ceil(spots.length * Math.min(1, heat * 1.3)));
  // Back to front, so a flame nearer the viewer stands before one behind it.
  const burning = spots.slice(0, lit).map((s, k) => ({ ...s, k }));
  burning.sort((a, b) => a.y - b.y);
  for (const { x, y, k } of burning) {
    const edge = 1 - 0.6 * (k / lit);
    const size = (0.3 + 0.7 * heat) * edge;
    const height = (FLAME.low + noise(k, frame >> 1) * FLAME.high) * size;
    flame(g, x, y, height, FLAME.wide * (0.5 + 0.5 * size), frame + k * 5);
  }
  for (let i = 0; i < Math.min(95, w * 2) * heat; i += 1) {
    const at = frame / 14 + noise(i, 7);
    const [age, turn] = [at % 1, Math.floor(at)];
    g.fillStyle = i % 3 ? '#ffb066' : '#ffe9b0';
    g.globalAlpha = 1 - age * 0.7;
    const x = noise(i, turn) * w + age * 44;
    const y = h * 0.5 - age * (h * 0.5 + 80) * noise(turn, i);
    const size = i % 4 ? 1 : 2;
    g.fillRect(Math.round(x), Math.round(y), size, size);
  }
  g.globalAlpha = 1;
}

function smoke(g: CanvasRenderingContext2D, w: number, i: number, frame: number): void {
  const at = frame / 40 + noise(i, 11);
  const [age, turn] = [at % 1, Math.floor(at)];
  const [x, y] = [noise(i, turn) * w + age * 46, 4 - age * 74];
  const r = Math.round(3 + age * 9);
  g.fillStyle = `rgba(${60 - age * 20},${48 - age * 14},${62 - age * 8},${0.42 * (1 - age) + 0.03})`;
  for (let j = -r; j < r; j += 1) {
    const half = Math.round(Math.sqrt(r * r - j * j));
    g.fillRect(Math.round(x) - half, Math.round(y) + j, half * 2, 1);
  }
}

/** One tongue of flame standing on (x, y): red outside, then orange, yellow and white within. */
function flame(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  width: number,
  sway: number,
): void {
  for (let j = 0; j < height; j += 1) {
    const up = j / height;
    const half = (width * (1 - up) * (1 + 0.35 * Math.sin(j * 0.9 + sway))) / 2;
    const lean = Math.sin(j * 0.48 + sway * 0.7) * 1.7 * up;
    for (const [share, colour] of BANDS) {
      if (up >= share + 0.12) continue;
      g.fillStyle = colour;
      const wide = Math.max(1, Math.round(half * share * 2));
      g.fillRect(Math.round(x + lean - wide / 2), Math.round(y - j), wide, 1);
    }
  }
}
