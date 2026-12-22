// A stone circle drawn on its site by the stages standing (P7 Slice 9 part 3b, V-364 q1): a ring
// of low stones, then standing stones on it, then lintels across their tops. Script-drawn
// stand-ins in the UI's iron, ink and bone; how many stages stand is the worker's `circle`.
import type Phaser from 'phaser';
import { cssToken } from './tokens.ts';

const TILE = 32;
const STONES = 10;

const hex = (name: string, fallback: string): number =>
  Number.parseInt(cssToken(name, fallback).slice(1), 16);

/** The circle on rect (x, y, w, h) in tiles, `laid` stages standing, into `g`. */
export function circleStones(
  g: Phaser.GameObjects.Graphics,
  m: { x: number; y: number; w: number; h: number },
  laid: number,
): void {
  const [ink, iron, bone] = [
    hex('--map-dark', '#1a110b'),
    hex('--map-iron', '#6b6660'),
    hex('--map-bone-soft', '#d8cba8'),
  ];
  const cx = (m.x + m.w / 2) * TILE;
  const cy = (m.y + m.h / 2) * TILE;
  const r = (Math.min(m.w, m.h) * TILE) / 2 - 14;
  const at = (i: number) => {
    const a = (i / STONES) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  };
  const stone = (x: number, y: number, w: number, h: number) => {
    g.fillStyle(ink, 1).fillRect(x - w / 2 - 1, y - h - 1, w + 2, h + 2);
    g.fillStyle(iron, 1).fillRect(x - w / 2, y - h, w, h);
    g.fillStyle(bone, 1).fillRect(x - w / 2, y - h, 2, h);
  };
  for (let i = 0; i < STONES; i++) {
    const [x, y] = at(i);
    if (laid >= 2) stone(x, y + 4, 8, 18);
    else stone(x, y + 3, 10, 6);
  }
  if (laid < 3) return;
  // Lintels: a slab across each pair of neighbouring stones' tops.
  for (let i = 0; i < STONES; i += 2) {
    const [x0, y0] = at(i);
    const [x1, y1] = at(i + 1);
    const [x, y] = [(x0 + x1) / 2, Math.min(y0, y1) - 13];
    const w = Math.abs(x1 - x0) + 10;
    stone(x, y + 4, Math.max(w, 12), 5);
  }
}
