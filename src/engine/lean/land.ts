// What the land around the green offers (6U Slice 3, V-276 q1): lake tiles, trees and rock-face
// tiles within a lean's reach of the green, and the head in the flock. Lakes are joined lake
// tiles, found once a map (the generator sets water once).
import { WATER, type EngineContent, type LeanKindDef, type WorldState } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import { flocksOf, headOf } from '../flock/index.ts';
import { findsOf } from './finds.ts';

const LAKE = (WATER as readonly string[]).indexOf('lake');

/** Each tile's lake (index among the lakes found, in tile order of their first tile), or -1. */
const LAKES = new WeakMap<object, Int32Array>();
export function lakeIndex(world: WorldState): Int32Array {
  const map = world.map;
  let at = LAKES.get(map);
  if (at) return at;
  at = new Int32Array(map.water.length).fill(-1);
  let n = 0;
  for (let i = 0; i < map.water.length; i += 1) {
    if (map.water[i] !== LAKE || at[i]! >= 0) continue;
    const todo = [i];
    at[i] = n;
    while (todo.length) {
      const t = todo.pop()!;
      const [x, y] = [t % map.width, Math.floor(t / map.width)];
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
        const j = ny * map.width + nx;
        if (map.water[j] === LAKE && at[j]! < 0) {
          at[j] = n;
          todo.push(j);
        }
      }
    }
    n += 1;
  }
  LAKES.set(map, at);
  return at;
}

/** The lakes with a tile within `reach` of the green (indices). */
export function lakesNear(world: WorldState, reach: number): Set<number> {
  const at = lakeIndex(world);
  const out = new Set<number>();
  eachNear(world, reach, (i) => {
    if (at[i]! >= 0) out.add(at[i]!);
  });
  return out;
}

/** Calls `f` with every tile index within `reach` (corners count one) of the green. */
function eachNear(world: WorldState, reach: number, f: (i: number) => void): void {
  const { map } = world;
  const g = greenOf(world);
  for (let y = Math.max(0, g.y - reach); y <= Math.min(map.height - 1, g.y + reach); y += 1)
    for (let x = Math.max(0, g.x - reach); x <= Math.min(map.width - 1, g.x + reach); x += 1)
      f(y * map.width + x);
}

/** A rock-face tile: its ground is one of `leans.rock`. */
const rockKinds = (content: EngineContent): Set<number> =>
  new Set(content.terrain.kinds.flatMap((k, i) => (content.leans.rock.includes(k.id) ? [i] : [])));

/** A standing tree (not a fallen log or a stump). */
export const isStanding = (world: WorldState, content: EngineContent, i: number): boolean => {
  const f = world.map.features[i]!;
  return !!f && content.features[f - 1]?.kind === 'tree';
};

/** What the land offers a lean now: lake tiles, standing trees or rock tiles within its reach of
 * the green, or the head in the flock; part 2's finds (finds.ts). */
export function landOf(world: WorldState, content: EngineContent, def: LeanKindDef): number {
  const found = findsOf(world, content, def);
  if (found !== undefined) return found;
  const { land, reach } = def.opens;
  if (land === 'flock') return flocksOf(world).reduce((n, f) => n + headOf(world, f), 0);
  let n = 0;
  if (land === 'lake') eachNear(world, reach, (i) => (n += world.map.water[i] === LAKE ? 1 : 0));
  else if (land === 'trees')
    eachNear(world, reach, (i) => (n += isStanding(world, content, i) ? 1 : 0));
  else {
    const rock = rockKinds(content);
    eachNear(world, reach, (i) => (n += rock.has(world.map.tiles[i]!) ? 1 : 0));
  }
  return n;
}

/** The tile of `by` ground nearest the green within `reach`: water, a standing tree or a rock
 * face; undefined if none. */
export function nearestOf(
  world: WorldState,
  content: EngineContent,
  by: 'water' | 'trees' | 'rock',
  reach: number,
): number | undefined {
  const { map } = world;
  const g = greenOf(world);
  const rock = rockKinds(content);
  const fits = (i: number) =>
    by === 'water'
      ? map.water[i] === LAKE || WATER[map.water[i]!] === 'river'
      : by === 'trees'
        ? isStanding(world, content, i)
        : rock.has(map.tiles[i]!);
  for (let r = 1; r <= reach; r += 1)
    for (let dy = -r; dy <= r; dy += 1)
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const [x, y] = [g.x + dx, g.y + dy];
        if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
        if (fits(y * map.width + x)) return y * map.width + x;
      }
  return undefined;
}
