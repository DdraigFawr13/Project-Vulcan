// The dark paths' marks on the map, for the player alone (6E Slice 5 part 2, V-263 q5 A): camp
// smoke, night lights at a cult's stone and a sack where food is hidden or hoarded, each in a
// ring that is dashed while the valley does not know and solid once it does (shape, not colour
// alone). Drawn in ink and bone like the face marks; where and what come from the snapshot's
// `BuildView`. A tap on the tile opens its page with the mark's line; nothing here is a lever.
import Phaser from 'phaser';
import type { BuildView, DarkMark } from '../worker/index.ts';
import { cssToken } from './tokens.ts';

const TILE = 32;
// Over the buildings and people, under the street names (9.5) and the selection (10).
const DEPTH = 9.4;
const RING = 13;
const DASHES = 10;

/** Hex colour from a CSS token. */
const hex = (name: string, fallback: string): number =>
  Phaser.Display.Color.HexStringToColor(cssToken(name, fallback)).color;

export class DarkMarks {
  private shapes: Phaser.GameObjects.Graphics[] = [];
  private marks: DarkMark[] | undefined;
  private key = '';
  private z = 0;
  private live = false;
  private readonly scene: Phaser.Scene;
  private readonly parent: HTMLElement;

  constructor(game: Phaser.Game, scene: Phaser.Scene, parent: HTMLElement) {
    this.scene = scene;
    this.parent = parent;
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.live = true;
        this.draw();
      }),
    );
  }

  set(view: BuildView): void {
    this.marks = view.dark;
    this.draw();
  }

  /** The first mark drawn, in map px (its tile's middle), for the browser check. */
  first(): { x: number; y: number } | undefined {
    const m = this.z === 0 ? this.marks?.[0] : undefined;
    return m && { x: (m.x + 0.5) * TILE, y: (m.y + 0.5) * TILE };
  }

  setLevel(z: number): void {
    this.z = z;
    this.key = '';
    this.draw();
  }

  private draw(): void {
    if (!this.live || !this.marks) return;
    const key = JSON.stringify([this.z, this.marks]);
    if (key === this.key) return;
    this.key = key;
    for (const s of this.shapes) s.destroy();
    this.shapes = this.z === 0 ? this.marks.map((m) => this.mark(m)) : [];
    // For the browser check: the marks drawn now, secret ones counted apart.
    this.parent.dataset['darkMarks'] = String(this.shapes.length);
    const secret = this.z === 0 ? this.marks.filter((m) => !m.known).length : 0;
    this.parent.dataset['darkSecret'] = String(secret);
  }

  private mark(m: DarkMark): Phaser.GameObjects.Graphics {
    const ink = hex('--oak-dark', '#1a110b');
    const bone = hex('--bone', '#efe2c2');
    const g = this.scene.add.graphics().setDepth(DEPTH);
    const [cx, cy] = [(m.x + 0.5) * TILE, (m.y + 0.5) * TILE];
    ring(g, cx, cy, m.known, ink, bone);
    if (m.kind === 'camp') smoke(g, cx, cy, bone, ink);
    else if (m.kind === 'lights') lights(g, cx, cy, hex('--ember', '#c8743a'), ink);
    else sack(g, cx, cy, bone, ink);
    return g;
  }
}

/** The ring round a mark: a bone line on an ink one, solid once known, dashed while secret. */
function ring(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  known: boolean,
  ink: number,
  bone: number,
) {
  for (const [w, c] of [
    [4, ink],
    [2, bone],
  ] as const) {
    g.lineStyle(w, c, 1);
    if (known) g.strokeCircle(x, y, RING);
    else
      for (let i = 0; i < DASHES; i++) {
        const a = (i / DASHES) * Math.PI * 2;
        g.beginPath();
        g.arc(x, y, RING, a, a + Math.PI / DASHES);
        g.strokePath();
      }
  }
}

/** Three puffs rising to the right: camp smoke. */
function smoke(g: Phaser.GameObjects.Graphics, x: number, y: number, bone: number, ink: number) {
  for (const [dx, dy, r] of [
    [-3, 4, 4],
    [1, -1, 3.5],
    [5, -6, 3],
  ] as const) {
    g.fillStyle(ink, 1).fillCircle(x + dx, y + dy, r + 1);
    g.fillStyle(bone, 1).fillCircle(x + dx, y + dy, r);
  }
}

/** Three small flames round a stone: night lights. */
function lights(g: Phaser.GameObjects.Graphics, x: number, y: number, ember: number, ink: number) {
  g.fillStyle(ink, 1).fillRect(x - 3, y - 2, 6, 7);
  for (const [dx, dy] of [
    [-6, -3],
    [0, -7],
    [6, -3],
  ] as const) {
    g.fillStyle(ink, 1).fillCircle(x + dx, y + dy, 2.5);
    g.fillStyle(ember, 1).fillCircle(x + dx, y + dy, 1.6);
  }
}

/** A tied sack: a stash or a hoard. */
function sack(g: Phaser.GameObjects.Graphics, x: number, y: number, bone: number, ink: number) {
  g.fillStyle(ink, 1)
    .fillCircle(x, y + 2, 6)
    .fillRect(x - 2.5, y - 6, 5, 4);
  g.fillStyle(bone, 1)
    .fillCircle(x, y + 2, 5)
    .fillRect(x - 1.5, y - 5, 3, 3);
}
