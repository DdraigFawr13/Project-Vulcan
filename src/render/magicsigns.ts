// The magic dark paths' signs inside a dark mark's ring (P7 Slice 9 part 3, V-364 q2), drawn by
// script as stand-ins in ink and bone like the other marks: a pale light at a grave, small fey
// lights at an old place, a bowl of offering at the hungry stone, a pale beast lying by a door.
import type Phaser from 'phaser';
import { cssToken } from './tokens.ts';

type Draw = (
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  bone: number,
  ink: number,
) => void;

/** A pale light over a low mound: a necromancer's night at the grave. */
const grave: Draw = (g, x, y, bone, ink) => {
  g.fillStyle(ink, 1).fillEllipse(x, y + 5, 16, 7);
  g.fillStyle(bone, 0.5).fillCircle(x, y - 3, 6);
  g.fillStyle(ink, 1).fillCircle(x, y - 3, 3.5);
  g.fillStyle(bone, 1).fillCircle(x, y - 3, 2.5);
};

/** Five small pale lights in a loose ring: the Fair Folk out at the old place. */
const fey: Draw = (g, x, y, bone, ink) => {
  for (const [dx, dy] of [
    [0, -7],
    [6, -2],
    [4, 6],
    [-4, 6],
    [-6, -2],
  ] as const) {
    g.fillStyle(ink, 1).fillCircle(x + dx, y + dy, 2.4);
    g.fillStyle(bone, 1).fillCircle(x + dx, y + dy, 1.4);
  }
};

/** A shallow bowl with bread in it: an offering left at the stone. */
const offering: Draw = (g, x, y, bone, ink) => {
  g.fillStyle(ink, 1).fillEllipse(x, y + 2, 18, 10);
  g.fillStyle(bone, 1).fillEllipse(x, y + 1, 15, 7);
  g.fillStyle(ink, 1)
    .fillCircle(x - 2, y - 2, 3)
    .fillCircle(x + 3, y - 1, 2.5);
};

/** A pale beast lying down, head to the right: the raised dead keeping the door. */
const raised: Draw = (g, x, y, bone, ink) => {
  g.fillStyle(ink, 1)
    .fillEllipse(x - 1, y + 2, 18, 10)
    .fillCircle(x + 7, y - 2, 4.5);
  g.fillStyle(bone, 1)
    .fillEllipse(x - 1, y + 2, 16, 8)
    .fillCircle(x + 7, y - 2, 3.5);
  g.fillStyle(ink, 1).fillCircle(x + 8, y - 3, 0.9);
};

export const SIGNS: Partial<Record<string, Draw>> = { grave, fey, offering, raised };

/** A small gilt four-point glint over a villager who cast in the last hour (V-364 defaults); none
 * clears it. Drawn into their sprite's container, so it walks with them. */
export function glintOn(
  scene: Phaser.Scene,
  box: Phaser.GameObjects.Container | undefined,
  cast: string | undefined,
  tall: number,
): void {
  if (!box) return;
  const had = box.getByName('glint');
  if (!cast) return void had?.destroy();
  if (had) return;
  const hex = (n: string, f: string) => Number.parseInt(cssToken(n, f).slice(1), 16);
  const [gilt, ink] = [hex('--gilt-leaf', '#d9a93a'), hex('--map-dark', '#1a110b')];
  // Beside the crown of someone `tall` map px high.
  const g = scene.add
    .graphics()
    .setName('glint')
    .setPosition(26, 34 - tall);
  const star = (r: number, c: number) => {
    g.fillStyle(c, 1).beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const d = i % 2 ? r / 3 : r;
      const [x, y] = [Math.sin(a) * d, -Math.cos(a) * d];
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath().fillPath();
  };
  star(7.5, ink);
  star(5.5, gilt);
  box.add(g);
}
