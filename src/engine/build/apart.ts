// A spot apart from the town (6E Slice 3's camp, Slice 4's hermit's cell): the nearest open,
// unbuilt, walkable surface tile `reach` or more tiles from the green, with `trees` trees or logs
// within `near` tiles and water within `water`, that `ok` allows. Nearest first, so a walk in to
// the green stays a walk and not a journey. Worded from the green ("wood north of the green").
import type { EngineContent, WorldState } from '../core/index.ts';
import { isTree } from '../goods/index.ts';
import { walkAt } from '../paths/index.ts';
import { greenOf } from './system.ts';

const WAYS: readonly [number, number, string][] = [
  [0, -1, 'north'],
  [1, -1, 'north-east'],
  [1, 0, 'east'],
  [1, 1, 'south-east'],
  [0, 1, 'south'],
  [-1, 1, 'south-west'],
  [-1, 0, 'west'],
  [-1, -1, 'north-west'],
];

/** The way from the green to (dx, dy), as "north-east". */
function wayOf(dx: number, dy: number): string {
  const sx = Math.abs(dx) * 2 < Math.abs(dy) ? 0 : Math.sign(dx);
  const sy = Math.abs(dy) * 2 < Math.abs(dx) ? 0 : Math.sign(dy);
  return WAYS.find(([x, y]) => x === sx && y === sy)?.[2] ?? 'north';
}

/** How many tiles within `r` of (x, y) pass `test`, stopping once `enough` do. */
function around(
  world: WorldState,
  [x, y, r]: [number, number, number],
  enough: number,
  test: (i: number) => boolean,
): number {
  const { width, height } = world.map;
  let n = 0;
  for (let yy = Math.max(0, y - r); yy <= Math.min(height - 1, y + r); yy++)
    for (let xx = Math.max(0, x - r); xx <= Math.min(width - 1, x + r); xx++)
      if (test(yy * width + xx) && ++n >= enough) return n;
  return n;
}

export interface ApartRule {
  reach: number;
  trees: number;
  near: number;
  water: number;
}

/** The spot apart and its words, or undefined if none fits. */
export function siteApart(
  world: WorldState,
  content: EngineContent,
  s: ApartRule,
  ok: (x: number, y: number) => boolean = () => true,
): { x: number; y: number; where: string } | undefined {
  const { width, height, tiles } = world.map;
  const g = greenOf(world);
  const water = (i: number) => !!content.terrain.kinds[tiles[i]!]?.water;
  const spots: [number, number, number][] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const d = (x - g.x) * (x - g.x) + (y - g.y) * (y - g.y);
      if (d >= s.reach * s.reach) spots.push([d, x, y]);
    }
  spots.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  for (const [, x, y] of spots) {
    const i = y * width + x;
    if (!walkAt(content, world.map, 0, i) || water(i) || world.map.built[i]) continue;
    if (around(world, [x, y, s.near], s.trees, (j) => isTree(world, content, j)) < s.trees)
      continue;
    if (!around(world, [x, y, s.water], 1, water) || !ok(x, y)) continue;
    return { x, y, where: `wood ${wayOf(x - g.x, y - g.y)} of the green` };
  }
  return undefined;
}
