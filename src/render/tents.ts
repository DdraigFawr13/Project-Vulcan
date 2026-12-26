// Two hide tents, one each side of a camp's fire (P8 Slice 5), drawn by code like the stone circle
// (circlestones.ts): a stand-in in the UI's own colours, dark-edged so it reads on any ground.
import type Phaser from 'phaser';
import { cssToken } from './tokens.ts';

const hex = (name: string, fallback: string): number =>
  Number.parseInt(cssToken(name, fallback).slice(1), 16);

/** Half a tent's width, and its height, in map px. */
const [HALF, TALL] = [17, 30];

/** The tents about (x, y), the camp's middle, in map px. */
export function tents(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  const [ink, hide, pale] = [
    hex('--map-dark', '#1a110b'),
    hex('--map-hide', '#8a6a45'),
    hex('--map-bone-soft', '#d8cba8'),
  ];
  for (const [cx, foot] of [
    [x - 30, y + 14],
    [x + 30, y + 14],
  ] as const) {
    const top = foot - TALL;
    // The poles cross over the top.
    g.lineStyle(2, ink, 1);
    g.lineBetween(cx - 4, top - 6, cx + 3, top + 3).lineBetween(cx + 4, top - 6, cx - 3, top + 3);
    g.fillStyle(ink, 1).fillTriangle(cx, top - 3, cx - HALF - 2, foot + 2, cx + HALF + 2, foot + 2);
    g.fillStyle(hide, 1).fillTriangle(cx, top, cx - HALF, foot, cx + HALF, foot);
    // The lit side, a seam, and the dark way in.
    g.fillStyle(pale, 0.35).fillTriangle(cx, top, cx - HALF, foot, cx - 5, foot);
    g.fillStyle(ink, 1).fillTriangle(cx, top + 10, cx - 5, foot, cx + 6, foot);
  }
}
