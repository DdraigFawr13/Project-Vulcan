// The spells of a fight on the map (P8 Slice 10, V-440 defaults): each told by its shape, not its
// colour alone, stand-ins until the PixelLab pass. A streak (flame lash), a sheen (slick ground), a
// ring of clods (grip of the earth), arcs (buffet), a closing stitch (staunch), a wavering ring
// (falter). Still pictures: they stay the minute their round is on screen, so nothing pulses.
import type Phaser from 'phaser';

type Pen = Phaser.GameObjects.Graphics;
type Spot = { x: number; y: number };

export interface SpellInks {
  ink: number;
  bone: number;
  ember: number;
  hide: number;
  red: number;
}

/** A line drawn twice, dark and wide under `colour`, so it reads on any ground. */
function stroke(g: Pen, points: readonly Spot[], colour: number, ink: number, width = 3): void {
  for (const [w, c] of [
    [width + 2, ink],
    [width, colour],
  ] as const) {
    g.lineStyle(w, c, 1).beginPath();
    points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.strokePath();
  }
}

const round = (at: Spot, rx: number, ry: number, n: number, from = 0, to = Math.PI * 2): Spot[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return { x: at.x + rx * Math.cos(a), y: at.y + ry * Math.sin(a) };
  });

/** Each spell by what it does (fight.json `magic.spells`), from the caster `by` to the foe `on`. */
const SHAPES: Readonly<Record<string, (g: Pen, by: Spot, on: Spot, c: SpellInks) => void>> = {
  burn(g, by, on, c) {
    const [dx, dy] = [on.x - by.x, on.y - by.y];
    const n = Math.hypot(dx, dy) || 1;
    const bent = (k: number, side: number) => ({
      x: by.x + dx * k - (dy / n) * side,
      y: by.y - 8 + dy * k + (dx / n) * side,
    });
    stroke(g, [bent(0.1, 0), bent(0.35, 6), bent(0.6, -6), bent(1, 0)], c.ember, c.ink, 4);
    g.fillStyle(c.bone, 1).fillCircle(on.x, on.y - 8, 4);
  },
  slip(g, _by, on, c) {
    const low = { x: on.x, y: on.y + 12 };
    g.fillStyle(c.ink, 0.45).fillEllipse(low.x, low.y, 46, 18);
    for (const [dy, half] of [
      [-4, 10],
      [0, 17],
      [4, 10],
    ] as const)
      g.lineStyle(2, c.bone, 0.9).lineBetween(low.x - half, low.y + dy, low.x + half, low.y + dy);
  },
  hold(g, _by, on, c) {
    for (const p of round({ x: on.x, y: on.y + 10 }, 20, 10, 8).slice(1)) {
      g.fillStyle(c.ink, 1).fillRect(p.x - 5, p.y - 5, 10, 9);
      g.fillStyle(c.hide, 1).fillRect(p.x - 4, p.y - 4, 8, 6);
    }
  },
  gust(g, by, on, c) {
    const way = Math.atan2(on.y - by.y, on.x - by.x);
    for (const r of [18, 26, 34])
      stroke(g, round(by, r, r, 8, way - 0.7, way + 0.7), c.bone, c.ink, 2);
  },
  staunch(g, by, _on, c) {
    const y = by.y - 6;
    stroke(
      g,
      [
        { x: by.x - 12, y },
        { x: by.x + 12, y },
      ],
      c.red,
      c.ink,
      3,
    );
    for (const x of [-8, 0, 8])
      stroke(
        g,
        [
          { x: by.x + x - 2, y: y - 6 },
          { x: by.x + x + 2, y: y + 6 },
        ],
        c.bone,
        c.ink,
        2,
      );
  },
  falter(g, _by, on, c) {
    const wavy = round({ x: on.x, y: on.y - 6 }, 1, 1, 48).map((p, i) => {
      const r = 19 + (i % 6 < 3 ? 3 : -3);
      return { x: on.x + (p.x - on.x) * r, y: on.y - 6 + (p.y - on.y + 6) * r };
    });
    stroke(g, wavy, c.bone, c.ink, 2);
  },
};

/** Draws a spell that `does` this, from `by` to `on`. */
export const drawSpell = (g: Pen, does: string, by: Spot, on: Spot, inks: SpellInks): void =>
  SHAPES[does]?.(g, by, on, inks);
