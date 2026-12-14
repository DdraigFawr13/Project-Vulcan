// Flood water on the map (6F Slice 8, V-306 q2, q3): see-through muddy water over flooded ground
// (`flood.water.<1|2>`, so fields and homes under it still read), a pale edge where it meets dry
// ground (`flood.edge.<mask>`), darker silted ground (`flood.silt.<1|2>`) and the highest
// remembered flood's dotted wrack line (`flood.line.<mask>`), all from the `tiles-world` sheet.
// The chunks' `flood` bytes say where water and silt are; the worker's `FloodLineView` where the
// line runs. Over floors, under walls and people (depth 4.5 to 4.7). Kept only for the window near
// the camera (tile-window.ts), like wear.ts; none of it is game state.
import type Phaser from 'phaser';
import { content } from '../content/index.ts';
import type { ChunkView, FloodLineView } from '../worker/index.ts';
import { frameIndex, variantOf } from './frames.ts';
import { WindowTiles, type Area } from './tile-window.ts';

const GROUND = 'tiles-world';
const WET = 1;
const SILT = 2;
const WATER = 4;

export class FloodLayer {
  private readonly scene: Phaser.Scene;
  private tiles: WindowTiles | undefined;
  private z = 0;
  private width = 0;
  private height = 0;
  /** Per map tile: WET, SILT and WATER (a lake, stream or river tile) bits. */
  private state = new Uint8Array(0);
  /** Per map tile: the flood line's sides, 0 off it. */
  private line = new Uint8Array(0);
  private readonly water = new Uint8Array(content.terrain.kinds.length);

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    content.terrain.kinds.forEach((k, i) => (this.water[i] = k.water ? 1 : 0));
  }

  setMapSize(width: number, height: number): void {
    [this.width, this.height] = [width, height];
    this.state = new Uint8Array(width * height);
    this.line = new Uint8Array(width * height);
  }

  applyChunks(chunks: readonly ChunkView[]): void {
    const changed: ChunkView[] = [];
    for (const c of chunks) {
      if (c.z !== 0) continue;
      for (let row = 0; row < c.h; row += 1)
        for (let col = 0; col < c.w; col += 1) {
          const at = row * c.w + col;
          const water = this.water[c.tiles[at]!] ? WATER : 0;
          this.state[(c.y + row) * this.width + c.x + col] = (c.flood?.[at] ?? 0) | water;
        }
      changed.push(c);
    }
    // A chunk's edge tiles depend on its neighbours: repaint it with a tile's ring around it.
    if (this.tiles?.ready)
      for (const c of changed) this.paintArea({ x: c.x - 1, y: c.y - 1, w: c.w + 2, h: c.h + 2 });
  }

  /** The flood line, when the worker sends it afresh. */
  setLine(view: FloodLineView | undefined): void {
    if (!view) return;
    this.line.fill(0);
    view.tiles.forEach((i, k) => {
      if (i < this.line.length) this.line[i] = view.sides[k]!;
    });
    if (this.tiles?.ready) this.paintWindow();
  }

  setLevel(z: number): void {
    this.z = z;
    this.tiles?.setWanted(z === 0);
  }

  place(area: Area): void {
    if (!this.scene.textures.exists(GROUND)) return;
    this.tiles ??= new WindowTiles(
      this.scene,
      [GROUND],
      [{ depth: 4.5 }, { depth: 4.55 }, { depth: 4.6 }],
    );
    this.tiles.setWanted(this.z === 0);
    this.tiles.place(area);
    this.paintWindow();
  }

  show(on: boolean): void {
    this.tiles?.setShown(on);
  }

  /** Whether tile (x, y) is flooded, treating off-map and water tiles as wet (no edge there). */
  private wetAt(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return true;
    return (this.state[y * this.width + x]! & (WET | WATER)) !== 0;
  }

  private paintWindow(): void {
    this.paintArea(this.tiles!.area);
  }

  private paintArea(a: Area): void {
    const tiles = this.tiles!;
    for (let y = Math.max(0, a.y); y < Math.min(a.y + a.h, this.height); y += 1)
      for (let x = Math.max(0, a.x); x < Math.min(a.x + a.w, this.width); x += 1)
        if (tiles.has(x, y)) this.paint(x, y);
  }

  private frame(name: string): number {
    return this.scene.textures.get(GROUND).has(name)
      ? frameIndex(this.scene.textures, GROUND, name)
      : -1;
  }

  private paint(x: number, y: number): void {
    const tiles = this.tiles!;
    const i = y * this.width + x;
    const s = this.state[i]!;
    const wet = (s & WET) !== 0;
    const v = variantOf(x, y, 2);
    const base = wet ? `flood.water.${v}` : s & SILT ? `flood.silt.${v}` : '';
    tiles.put(0, base ? this.frame(base) : -1, x, y);
    let mask = 0;
    if (wet) {
      if (!this.wetAt(x, y - 1)) mask |= 1;
      if (!this.wetAt(x + 1, y)) mask |= 2;
      if (!this.wetAt(x, y + 1)) mask |= 4;
      if (!this.wetAt(x - 1, y)) mask |= 8;
    }
    tiles.put(1, mask ? this.frame(`flood.edge.${mask}`) : -1, x, y);
    const line = this.line[i]!;
    tiles.put(2, line ? this.frame(`flood.line.${line}`) : -1, x, y);
  }
}
