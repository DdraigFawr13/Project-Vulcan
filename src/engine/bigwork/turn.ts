// The turned river (6F Slice 7, V-304 q2, q4): a big work of its own kind, offered for the trouble
// `river` while The land stands at Bend it (choose.ts). It is sited by the river's course, not a
// footprint: the stretch of river within `river.reach` of the green, `margin` tiles of river past
// it each way, is to lie still as a pond; a new bed is dug from above it to below it over dry
// ground on the far side of the river from the green, at most `rise` metres over the river at the
// stretch's top and `longest` tiles long, with nothing standing on it; a dam closes the pond above.
// Its stages are the bed, the dam and the sluices where the bed meets the river. Finished, the
// river runs in the new bed (map `setWater`), the old stretch is a pond and the dam stands on dry
// ground; nothing is done that would leave water short of the map's edge or a lake.
import { WATER, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { greenOf, workRows } from '../build/index.ts';
import { removeEntity } from '../entity/index.ts';
import { setBuilt, setWater, stillReaches } from '../map/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { chainage, corridorOf, forgetCorridor, sides, standing } from '../weather/index.ts';

const RIVER = WATER.indexOf('river');
const LAKE = WATER.indexOf('lake');
const STREAM = WATER.indexOf('stream');

/** A turned river's course: its new bed (from above to below), the dam, the sluices, the pond. */
export interface Course {
  bed: number[];
  dam: number[];
  gate: number[];
  pond: number[];
}

const apart = (w: number, i: number, x: number, y: number): number =>
  Math.max(Math.abs((i % w) - x), Math.abs(Math.floor(i / w) - y));

/** Dry tiles within `box` of the green reached from it without crossing water: the homes' side. */
function homeSide(world: WorldState, box: number): Set<number> {
  const map = world.map;
  const g = greenOf(world);
  const start = g.y * map.width + g.x;
  const seen = new Set([start]);
  const queue = [start];
  for (let k = 0; k < queue.length; k += 1)
    for (const j of sides(map.width, map.height, queue[k]!))
      if (!seen.has(j) && !map.water[j] && apart(map.width, j, g.x, g.y) <= box) {
        seen.add(j);
        queue.push(j);
      }
  return seen;
}

/** The stretch by the homes: the river tiles joined to those within `reach` of the green, no more
 * than `margin` of chainage past them each way; `top` its uppermost tiles, `foot` its lowest. */
function stretchBy(world: WorldState, content: EngineContent, d: Int32Array) {
  const map = world.map;
  const g = greenOf(world);
  const { reach, margin } = content.works.river;
  const close: number[] = [];
  let near = Infinity;
  for (let i = 0; i < d.length; i += 1) {
    const far = apart(map.width, i, g.x, g.y);
    if (map.water[i] !== RIVER || d[i]! < 0 || far > reach) continue;
    close.push(i);
    near = Math.min(near, far);
  }
  if (!close.length) return undefined;
  const ds = close.map((i) => d[i]!);
  const [lo, hi] = [Math.max(1, Math.min(...ds) - margin), Math.max(...ds) + margin];
  const seen = new Set(close);
  const queue = [...close];
  for (let k = 0; k < queue.length; k += 1)
    for (const j of sides(map.width, map.height, queue[k]!))
      if (!seen.has(j) && map.water[j] === RIVER && d[j]! >= lo && d[j]! <= hi) {
        seen.add(j);
        queue.push(j);
      }
  const all = [...seen];
  const [up, down] = [Math.max(...all.map((i) => d[i]!)), Math.min(...all.map((i) => d[i]!))];
  return {
    all,
    top: all.filter((i) => d[i]! >= up - 2),
    foot: all.filter((i) => d[i]! <= down + 2),
    near,
  };
}

/** Dry tiles beside `tiles`. */
function drySide(map: WorldState['map'], tiles: number[]): number[] {
  return tiles.flatMap((i) => sides(map.width, map.height, i).filter((j) => !map.water[j]));
}

/** The shortest new bed from above the stretch to below it over allowed ground, or undefined. */
function bedFrom(
  world: WorldState,
  heads: number[],
  mouths: Set<number>,
  ok: (i: number) => boolean,
  longest: number,
) {
  const map = world.map;
  const back = new Map<number, number>(heads.filter(ok).map((h) => [h, -1]));
  const queue = [...back.keys()];
  for (let k = 0; k < queue.length && k < longest * longest; k += 1) {
    const i = queue[k]!;
    if (mouths.has(i)) {
      const bed: number[] = [];
      for (let t = i; t >= 0; t = back.get(t)!) bed.unshift(t);
      return bed.length <= longest ? bed : undefined;
    }
    for (const j of sides(map.width, map.height, i))
      if (!back.has(j) && ok(j)) {
        back.set(j, i);
        queue.push(j);
      }
  }
  return undefined;
}

/** Where the river could be turned now, or undefined with no ground for it. */
export function courseFor(world: WorldState, content: EngineContent): Course | undefined {
  const map = world.map;
  const dials = content.works.river;
  const d = chainage(map, map.water);
  const s = stretchBy(world, content, d);
  if (!s) return undefined;
  const g = greenOf(world);
  const home = homeSide(world, dials.reach + dials.margin);
  const held = standing(world);
  const top = Math.min(...s.top.map((i) => map.elevation[i]!));
  // A stream on the far side joins the new bed where the bed crosses it.
  const ok = (i: number) =>
    (!map.water[i] || map.water[i] === STREAM) &&
    !held.has(i) &&
    !home.has(i) &&
    apart(map.width, i, g.x, g.y) > s.near + 1 &&
    map.elevation[i]! <= top + dials.rise;
  const bed = bedFrom(world, drySide(map, s.top), new Set(drySide(map, s.foot)), ok, dials.longest);
  if (!bed) return undefined;
  const ends = new Set([...s.top, ...s.foot]);
  const still = s.all.filter((i) => !ends.has(i));
  const tops = new Set(s.top);
  const dam = still.filter((i) => sides(map.width, map.height, i).some((j) => tops.has(j)));
  const pond = still.filter((i) => !dam.includes(i));
  const course = { bed, dam, gate: [bed[0]!, bed.at(-1)!], pond };
  return dam.length && pond.length && reaches(map, course) ? course : undefined;
}

/** Whether a course sited earlier still fits the river now (a great flood may have moved it):
 * the pond and dam still river, the bed still dry ground or stream, and the turn still reaches. */
export function courseHolds(map: WorldState['map'], c: Course): boolean {
  return (
    !!c.bed.length &&
    [...c.pond, ...c.dam].every((i) => map.water[i] === RIVER) &&
    c.bed.every((i) => !map.water[i] || map.water[i] === STREAM) &&
    reaches(map, c)
  );
}

/** Whether the river, once turned, still takes all water to the edge or a lake. */
function reaches(map: WorldState['map'], c: Course): boolean {
  const water = Uint8Array.from(map.water);
  for (const i of c.bed) water[i] = RIVER;
  for (const i of c.pond) water[i] = LAKE;
  for (const i of c.dam) water[i] = 0;
  return stillReaches(map, water);
}

/** Sites a turned river: its course on the row, its bounds as its footprint; the words for the
 * sited line. Undefined with no ground. */
export function siteRiver(
  ctx: SystemContext,
  w: EntityRow,
): { x: number; y: number; w: number; h: number; dir: string; where: string } | undefined {
  const { world, content } = ctx;
  const c = courseFor(world, content);
  if (!c) return undefined;
  const width = world.map.width;
  const xs = c.bed.map((i) => i % width);
  const ys = c.bed.map((i) => Math.floor(i / width));
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [mx, my] = [(x + Math.max(...xs)) >> 1, (y + Math.max(...ys)) >> 1];
  const g = greenOf(world);
  Object.assign(w, c);
  return {
    ...{ x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 },
    dir: `${my < g.y ? 'north' : 'south'}${mx < g.x ? 'west' : 'east'}`,
    where: `a new bed of ${c.bed.length} tiles on the far side, a dam of ${c.dam.length} above the homes, and ${c.pond.length} tiles of the old river to lie still`,
  };
}

/** The work's course as its row keeps it. */
export const courseOf = (w: EntityRow): Course => ({
  bed: (w['bed'] as number[]) ?? [],
  dam: (w['dam'] as number[]) ?? [],
  gate: (w['gate'] as number[]) ?? [],
  pond: (w['pond'] as number[]) ?? [],
});

/** The tiles stage `n` of a turned river is laid on: the bed, the dam, the sluices. */
export const stageTiles = (w: EntityRow, n: number): number[] => {
  const c = courseOf(w);
  return [c.bed, c.dam, c.gate][n] ?? [];
};

/** The turned river is finished under `line` (its course checked by `courseHolds` first): the
 * river runs in the new bed (its parts give way to the water), the old stretch is a pond, the dam
 * stands on dry ground. State `turned`: the line, for those who read the move. */
export function turnRiver(ctx: SystemContext, w: EntityRow, line: number): void {
  const { world, content, state } = ctx;
  const map = world.map;
  const c = courseOf(w);
  const old = corridorOf(content, map);
  const kind = (id: string) => content.terrain.kinds.findIndex((k) => k.id === id);
  for (const i of [...c.bed]) {
    setBuilt(ctx, i % map.width, Math.floor(i / map.width), 0, line);
    setWater(ctx, i, RIVER, kind('water-shallow'), line);
  }
  for (const i of c.pond) setWater(ctx, i, LAKE, map.tiles[i]!, line);
  for (const i of c.dam) setWater(ctx, i, 0, kind('dirt'), line);
  const bed = new Set(c.bed);
  for (const p of workRows(world, w.id))
    if (bed.has((p['y'] as number) * map.width + (p['x'] as number)))
      removeEntity(world, 'plan', p.id);
  forgetCorridor(content, map, old, line);
  state['turned'] = line;
}
