// The day's tint over the view (8U Slice 7): warm toward the sun in the north-west, cool away from
// it and darker at the edges. A sheet of plain coloured squares and not a picture, which costs
// about four times as much to blend over the whole screen.
import type Phaser from 'phaser';
import { viewOf } from './view.ts';

const SKY_DEPTH = 8.55;
/** Squares across and down; each blends its corners' colours. */
const ACROSS = 6;
const DOWN = 10;
/** A colour and how strongly it lies at its fullest. */
interface Wash {
  rgb: readonly [number, number, number];
  most: number;
}
const SKIES = {
  ground: {
    warm: { rgb: [255, 214, 140], most: 0.1 },
    cool: { rgb: [70, 48, 120], most: 0.14 },
    edge: { rgb: [30, 12, 30], most: 0.26 },
  },
  snow: {
    warm: { rgb: [255, 255, 255], most: 0.08 },
    cool: { rgb: [90, 110, 200], most: 0.14 },
    edge: { rgb: [24, 20, 60], most: 0.2 },
  },
} as const satisfies Record<string, { warm: Wash; cool: Wash; edge: Wash }>;
export type SkyName = keyof typeof SKIES;
/** Where the edges' dark begins and is full, in parts of the view from its middle, which lies a
 * little above the screen's, clear of the page's band. */
const EDGE = { from: 0.34, to: 0.78, middle: 0.41 };

/** How dark the edges' closing-in is at a point of the view, 0 to 1; both run 0 to 1 over it. */
export function edgeAt(x: number, y: number): number {
  const off = Math.hypot(x - 0.5, y - EDGE.middle);
  return Math.min(1, Math.max(0, (off - EDGE.from) / (EDGE.to - EDGE.from)));
}

/** The one colour and strength that lays a point's washes on at once. */
export function skyAt(name: SkyName, x: number, y: number): { colour: number; alpha: number } {
  const { warm, cool, edge } = SKIES[name];
  const slope = x + y - 1;
  const washes: [Wash, number][] = [
    [warm, Math.max(0, -slope)],
    [cool, Math.max(0, slope)],
    [edge, edgeAt(x, y)],
  ];
  let alpha = 0;
  let rgb = [0, 0, 0];
  for (const [wash, share] of washes) {
    const over = wash.most * share;
    const whole = over + alpha * (1 - over);
    if (whole > 0) rgb = rgb.map((c, k) => (wash.rgb[k]! * over + c * alpha * (1 - over)) / whole);
    alpha = whole;
  }
  const [r, g, b] = rgb.map(Math.round) as [number, number, number];
  return { colour: (r << 16) | (g << 8) | b, alpha };
}

export class SkyTint {
  private readonly sheet: Phaser.GameObjects.Graphics;
  private readonly scene: Phaser.Scene;
  private key = '';

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.sheet = scene.add.graphics().setDepth(SKY_DEPTH);
  }

  /** Each frame: laid over exactly what the camera shows, `strength` 0 to 1. */
  update(name: SkyName, strength: number): void {
    const cam = this.scene.cameras.main;
    const { width, height, zoom } = cam;
    this.sheet.setVisible(strength > 0).setAlpha(strength);
    if (strength <= 0) return;
    const { x: left, y: top } = viewOf(cam);
    this.sheet.setPosition(left, top).setScale(1 / zoom);
    const key = `${name} ${width} ${height}`;
    if (key === this.key) return;
    this.key = key;
    this.sheet.clear();
    const [w, h] = [width / ACROSS, height / DOWN];
    for (let y = 0; y < DOWN; y += 1)
      for (let x = 0; x < ACROSS; x += 1) {
        const [a, b, c, d] = [0, 1, 2, 3].map((k) =>
          skyAt(name, (x + (k % 2)) / ACROSS, (y + (k >> 1)) / DOWN),
        ) as [Corner, Corner, Corner, Corner];
        this.sheet.fillGradientStyle(
          ...[a.colour, b.colour, c.colour, d.colour],
          ...[a.alpha, b.alpha, c.alpha, d.alpha],
        );
        this.sheet.fillRect(x * w, y * h, w, h);
      }
  }
}

type Corner = ReturnType<typeof skyAt>;
