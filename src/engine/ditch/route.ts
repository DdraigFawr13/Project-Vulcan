// A ditch's way (6F Slice 4, V-291): from water at least as high, along the shortest run that
// never climbs, to the ground it waters. Searched outwards from that ground, so each step out
// may only rise or stay level; it ends beside running water that stands as high as the last tile.
import { WATER, type WorldState, type EngineContent } from '../core/index.ts';
import { planAt } from '../build/index.ts';

const RUNNING = new Set(
  ['stream', 'river', 'lake', 'spring'].map((w) => WATER.indexOf(w as never)),
);

export interface Route {
  /** The water tile it runs from. */
  from: number;
  /** Its tiles, from the water's side to the ground it waters. */
  tiles: number[];
}

/** The four neighbours of tile `i` on a `w`-wide map of `n` tiles. */
export const sides = (w: number, n: number, i: number): number[] =>
  [i % w > 0 ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0 && j < n);

/** The shortest never-climbing way from `starts` to running water that `source` accepts, through
 * free open ground and the tiles of `through`, at most `most` tiles; undefined when none. */
export function routeTo(
  world: WorldState,
  content: EngineContent,
  starts: readonly number[],
  opts: { most: number; through: ReadonlySet<number>; source: (water: number) => boolean },
): Route | undefined {
  const map = world.map;
  const n = map.width * map.height;
  const w = map.width;
  const open = (i: number): boolean =>
    opts.through.has(i) ||
    (!map.water[i] &&
      !map.wet[i] &&
      !map.built[i] &&
      !!content.terrain.kinds[map.tiles[i]!]?.buildable &&
      !planAt(world, i % w, Math.floor(i / w)));
  const back = new Map<number, number>();
  let ring = starts.filter(open);
  for (const s of ring) back.set(s, -1);
  for (let step = 1; step <= opts.most && ring.length; step += 1) {
    const next: number[] = [];
    for (const i of ring) {
      for (const j of sides(w, n, i)) {
        const water = RUNNING.has(map.water[j]!) && !map.wet[j];
        if (water && map.elevation[j]! >= map.elevation[i]! && opts.source(j)) {
          const tiles: number[] = [];
          for (let k = i; k >= 0; k = back.get(k)!) tiles.push(k);
          return { from: j, tiles };
        }
        if (back.has(j) || !open(j) || map.elevation[j]! < map.elevation[i]!) continue;
        back.set(j, i);
        next.push(j);
      }
    }
    ring = next;
  }
  return undefined;
}
