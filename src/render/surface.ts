// What stands on the surface, as the light and the shadows need it (8U Slice 7): walls, doors, rock
// and trees near the camera, read from the scene's level arrays. `version` moves only when one of them
// in the window changed, so the pictures drawn from it are not redrawn for snow or prints.
import { content } from '../content/index.ts';
import type { LevelArrays } from './chunk-store.ts';
import { CLEAR, DOOR, ROCK, WALL, type Grid } from './light-math.ts';
import type { Area, WindowLayer } from './tile-window.ts';

/** Hurdles are low and open: light passes them and they throw no shadow worth drawing. */
const LOW = new Set(['build.hurdle', 'build.gate-hurdle']);

/** A repeatable 0 to 1 from two numbers, for flames and sparks. */
export function noise(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export class Surface implements WindowLayer {
  version = 0;
  area: Area = { x: 0, y: 0, w: 0, h: 0 };
  /** Whether snow lies on most of the window. */
  snowy = false;
  readonly grid: Grid = {
    width: 0,
    height: 0,
    at: (i) => {
      const level = this.level();
      return level ? this.kindAt(level, i) : CLEAR!;
    },
  };
  private digest = 0;
  private stale = false;
  /** CLEAR, WALL or DOOR by the chunks' `built` byte, and whether a feature byte is a tree. */
  private readonly kinds: number[];
  private readonly trees: boolean[];
  private readonly rock = content.terrain.kinds.map((k) => !!k.stone);
  private readonly level: () => LevelArrays | undefined;

  constructor(level: () => LevelArrays | undefined) {
    this.level = level;
    const kindOf = (p: { kind: string; art: string }) =>
      LOW.has(p.art) ? CLEAR : p.kind === 'wall' ? WALL : p.kind === 'door' ? DOOR : CLEAR;
    this.kinds = [CLEAR!, ...content.buildings.parts.map((p) => kindOf(p)!)];
    this.trees = [false, ...content.features.map((f) => f.art.startsWith('tree.'))];
  }

  get ready(): boolean {
    return this.area.w > 0 && !!this.level();
  }

  setMapSize(width: number, height: number): void {
    Object.assign(this.grid, { width, height });
    this.stale = true;
  }

  /** Chunks arrived: what stands may have changed. */
  touch(): void {
    this.stale = true;
  }

  place(area: Area): void {
    this.area = area;
    this.stale = true;
  }

  show(): void {}

  treeAt(i: number): boolean {
    return this.trees[this.level()?.things[i] ?? 0]!;
  }

  private kindAt(level: LevelArrays, i: number): number {
    const part = level.built[i]!;
    return part || !this.rock[level.ground[i]!] ? this.kinds[part]! : ROCK!;
  }

  /** Once a frame, before the light and the shadows: looks again if chunks came. */
  update(): void {
    const level = this.level();
    if (!this.stale || !level) return;
    this.stale = false;
    const { area, grid } = this;
    let [digest, snow] = [grid.width, 0];
    for (let y = area.y; y < Math.min(area.y + area.h, grid.height); y += 1)
      for (let x = area.x; x < Math.min(area.x + area.w, grid.width); x += 1) {
        const i = y * grid.width + x;
        const here = this.kindAt(level, i) + (this.treeAt(i) ? 4 : 0);
        digest = (Math.imul(digest, 31) + here) | 0;
        snow += level.snowLie[i]!;
      }
    this.snowy = snow * 2 > area.w * area.h;
    if (digest !== this.digest) [this.digest, this.version] = [digest, this.version + 1];
  }
}
