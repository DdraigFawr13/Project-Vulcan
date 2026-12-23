// Built parts and plans on the map (P3.1, P3.2), from the `buildings` sheet: floors under
// everything, then walls and doors, with plans drawn faint over the ground as what they will
// be. Slim walls are a band through the middle of their tile (the taste board's pick): a wall
// joins the walls and doors beside it, and on a side (or inner corner) that meets a floor the
// floor's half (or quarter) shows under it, so a wall reads over every floor and ground. A door
// is a narrow leaf over the band of the wall it stands in. A part to come down shows tinted.
// Plans are drawn whole into one picture that is then made faint, so the pieces of a planned
// wall and the floor halves under it never stack into darker patches.
// Pictures only: what is built comes from the chunks' `built` and the snapshot's plans.
import Phaser from 'phaser';
import { content } from '../content/index.ts';
import type { ChunkView, GoodsView } from '../worker/index.ts';
import { BUILDINGS } from './sheets.ts';
import { PARTS, type Piece } from './tapped.ts';

const TILE = 32;
// A lane's road: small cobbles set in earth (6D Slice 4 mock-up q3; PixelLab final, V-268 q9).
const LANE_ART = 'build.road-lane';
const PLAN_ALPHA = 0.5;
// A ruin (6D review q9), drawn by code from the house art: walls and doors ash-grey with every
// third wall fallen to a faint stub and no door leaf, the floor dark with moss.
const RUIN_WALL = 0x8c8478;
const RUIN_FLOOR = 0x6f7a58;
const RUIN_FALLEN = 0.35;
const DOWN_TINT = 0xd08060;
// The widest run of tiles drawn as one faint picture of plans.
const MOST_TILES = 64;
const SIDES = [
  ['n', 0, -1, 1],
  ['e', 1, 0, 2],
  ['s', 0, 1, 4],
  ['w', -1, 0, 8],
] as const;
const CORNERS = [
  ['ne', 1, -1],
  ['se', 1, 1],
  ['sw', -1, 1],
  ['nw', -1, -1],
] as const;

type Part = (typeof content.buildings.parts)[number];
interface Shown {
  part: Part;
  plan: boolean;
  down: boolean;
}

export class BuildSprites {
  private built = new Uint8Array(0);
  private width = 0;
  private plans: GoodsView['plans'] = [];
  private lanes = new Set<number>();
  private ruins = new Set<number>();
  private shown: (Phaser.GameObjects.Image | Phaser.GameObjects.RenderTexture)[] = [];
  private ghosts: { x: number; y: number; frame: string; s: Shown; depth: number }[] = [];
  private key = '';
  private z = 0;
  private live = false;
  private version = 0;

  private readonly scene: Phaser.Scene;

  constructor(game: Phaser.Game, scene: Phaser.Scene) {
    this.scene = scene;
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.live = true;
        this.draw();
      }),
    );
  }

  setMapSize(width: number, height: number): void {
    this.width = width;
    this.built = new Uint8Array(width * height);
    this.version += 1;
  }

  /** Copies the surface chunks' built parts; redraws if any changed. */
  applyChunks(chunks: readonly ChunkView[]): void {
    let changed = false;
    for (const c of chunks) {
      if (c.z !== 0 || !c.built) continue;
      for (let dy = 0; dy < c.h; dy += 1)
        for (let dx = 0; dx < c.w; dx += 1) {
          const i = (c.y + dy) * this.width + c.x + dx;
          const b = c.built[dy * c.w + dx]!;
          if (this.built[i] !== b) [this.built[i], changed] = [b, true];
        }
    }
    if (changed) {
      this.version += 1;
      this.draw();
    }
  }

  /** The plans, the lane tiles (6D Slice 4), whose road draws as `LANE_ART`, and the ruin tiles
   * (6D review q9), drawn broken. */
  setPlans(
    plans: GoodsView['plans'],
    lanes: readonly number[] = [],
    ruins: readonly number[] = [],
  ): void {
    this.plans = plans;
    this.lanes = new Set(lanes);
    this.ruins = new Set(ruins);
    this.draw();
  }

  setLevel(z: number): void {
    this.z = z;
    this.draw();
  }

  /** What shows on each surface tile: the built part, or a plan over bare ground. */
  private tiles(): Map<number, Shown> {
    const parts = content.buildings.parts;
    const out = new Map<number, Shown>();
    this.built.forEach((b, i) => {
      if (b) out.set(i, { part: parts[b - 1]!, plan: false, down: false });
    });
    for (const p of this.plans) {
      if (p.z !== 0) continue;
      const i = p.y * this.width + p.x;
      const part = parts.find((d) => d.id === p.part);
      const there = out.get(i);
      if (there) there.down = p.state === 'down';
      else if (part) out.set(i, { part, plan: true, down: p.state === 'down' });
    }
    return out;
  }

  private draw(): void {
    if (!this.live || !this.scene.textures.exists(BUILDINGS)) return;
    const key = `${this.z}:${this.version}:${JSON.stringify(this.plans)}:${[...this.lanes].join()}:${[...this.ruins].join()}`;
    if (key === this.key) return;
    this.key = key;
    for (const s of this.shown) s.destroy();
    this.shown = [];
    this.ghosts = [];
    if (this.z !== 0) return;
    const tiles = this.tiles();
    const at = (x: number, y: number) =>
      x < 0 || x >= this.width ? undefined : tiles.get(y * this.width + x);
    const joins = (s: Shown | undefined) => s?.part.kind === 'wall' || s?.part.kind === 'door';
    for (const [i, s] of tiles) {
      const [x, y] = [i % this.width, Math.floor(i / this.width)];
      const { kind } = s.part;
      if (kind === 'floor' || kind === 'stair' || kind === 'road') {
        this.put(
          x,
          y,
          kind === 'road' && this.lanes.has(i) ? LANE_ART : this.joined(s, x, y, at),
          s,
          4,
        );
        continue;
      }
      // A wall or door: the floor beside it shows on its side, then the band.
      for (const [side, dx, dy] of SIDES) {
        const n = at(x + dx, y + dy);
        if (n?.part.kind === 'floor') this.put(x, y, `${n.part.art}.half.${side}`, n, 4);
      }
      for (const [corner, dx, dy] of CORNERS) {
        const n = at(x + dx, y + dy);
        if (n?.part.kind === 'floor') this.put(x, y, `${n.part.art}.q.${corner}`, n, 4);
      }
      const mask = SIDES.reduce(
        (m, [, dx, dy, bit]) => (joins(at(x + dx, y + dy)) ? m | bit : m),
        0,
      );
      if (kind === 'wall') {
        this.put(x, y, `${s.part.art}.${mask}`, s, 7);
        continue;
      }
      // A door is a narrow leaf in the wall it stands in: that wall's band first, in the
      // material of the first wall beside it, then the leaf.
      const run = mask & 5 && !(mask & 10) ? 'v' : 'h';
      const wall = SIDES.map(([, dx, dy]) => at(x + dx, y + dy)).find(
        (n) => n?.part.kind === 'wall',
      );
      if (wall) this.put(x, y, `${wall.part.art}.${run === 'v' ? 5 : 10}`, s, 7);
      // A ruin's door has fallen: only the wall's band stands.
      if (!this.ruins.has(i)) this.put(x, y, `${s.part.art}.${run}`, s, 7);
    }
    this.drawGhosts();
  }

  /** A part drawn joined to the same part beside it (6F Slice 8: flood banks, terraces, a dam),
   * `<art>.<mask>` (sides 1 n, 2 e, 4 s, 8 w) when the sheet has that frame, else its one frame. */
  private joined(s: Shown, x: number, y: number, at: (x: number, y: number) => Shown | undefined) {
    const mask = SIDES.reduce(
      (m, [, dx, dy, bit]) => (at(x + dx, y + dy)?.part.id === s.part.id ? m | bit : m),
      0,
    );
    const frame = `${s.part.art}.${mask}`;
    return this.scene.textures.get(BUILDINGS).has(frame) ? frame : s.part.art;
  }

  /** The plans, stamped at full strength into one texture over their tiles, which is then shown
   * faint: floors first, then walls and doors. */
  private drawGhosts(): void {
    if (!this.ghosts.length) return;
    const xs = this.ghosts.map((g) => g.x);
    const ys = this.ghosts.map((g) => g.y);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const [w, h] = [Math.max(...xs) - x0 + 1, Math.max(...ys) - y0 + 1];
    // A texture the size of the whole map would be too big for some phones: far-apart plans
    // (test mode) are drawn one piece at a time instead.
    if (w > MOST_TILES || h > MOST_TILES) {
      for (const g of this.ghosts) this.image(g.x, g.y, g.frame, g.s, g.depth).setAlpha(PLAN_ALPHA);
      return;
    }
    const rt = this.scene.add.renderTexture(x0 * TILE, y0 * TILE, w * TILE, h * TILE);
    rt.setOrigin(0).setDepth(4).setAlpha(PLAN_ALPHA);
    const parts = [...this.ghosts].sort((a, b) => a.depth - b.depth);
    for (const g of parts)
      rt.stamp(BUILDINGS, g.frame, (g.x - x0) * TILE, (g.y - y0) * TILE, {
        originX: 0,
        originY: 0,
        ...(g.s.down && { tint: DOWN_TINT }),
      });
    rt.render();
    // What it was made of, for the picture on a tapped plan's page (tapped.ts).
    rt.setData(
      PARTS,
      parts.map((g): Piece => ({
        ...{ sheet: BUILDINGS, frame: g.frame, x: g.x * TILE, y: g.y * TILE },
        ...(g.s.down && { tint: DOWN_TINT }),
      })),
    );
    this.shown.push(rt);
  }

  private put(x: number, y: number, frame: string, s: Shown, depth: number): void {
    const sheet = this.scene.textures.get(BUILDINGS);
    if (!sheet.has(frame)) return;
    if (s.plan) this.ghosts.push({ x, y, frame, s, depth });
    else this.image(x, y, frame, s, depth);
  }

  private image(x: number, y: number, frame: string, s: Shown, depth: number) {
    const image = this.scene.add
      .image(x * TILE, y * TILE, BUILDINGS, frame)
      .setOrigin(0)
      .setDepth(depth);
    if (s.down) image.setTint(DOWN_TINT);
    else if (!s.plan && this.ruins.has(y * this.width + x)) this.ruined(image, x, y, depth);
    this.shown.push(image);
    return image;
  }

  /** A ruin's look (6D review q9): ash walls, a fallen wall every third tile by position, mossy
   * floors. */
  private ruined(image: Phaser.GameObjects.Image, x: number, y: number, depth: number): void {
    if (depth < 7) {
      image.setTint(RUIN_FLOOR);
      return;
    }
    image.setTint(RUIN_WALL);
    if ((x * 7 + y * 13) % 3 === 0) image.setAlpha(RUIN_FALLEN);
  }
}
