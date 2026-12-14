// Rivers that move (6F Slice 7, V-304 q1): a great flood (`river.great.over` cm or more past the
// banks and higher than any the valley has seen) takes a tile of low bank it covers on the outside
// of each bend (beside the river, `around` of the 25 tiles round it river), and leaves sand on the
// inside across from it (a river tile with `sand` of its 25 dry), so the river creeps but never
// widens; a bank with no such sand across from it stands. Where the
// flood covers a neck at most `neck` tiles across that skips `skip` or more tiles of river, it cuts
// across and the stretch it skipped lies still as a pond. Ground a building, plan or piece stands
// on is never taken. No change that would leave any water short of the map's edge or a lake is
// made (map course.ts). Each changed tile cites the line; the corridor is worked out anew.
import { WATER, type EngineContent, type WorldState } from '../core/index.ts';
import { setWater, stillReaches } from '../map/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { forgetCorridor, sides, underWater, type Corridor } from './corridor.ts';

const RIVER = WATER.indexOf('river');
const LAKE = WATER.indexOf('lake');

/** Tiles of the surface something of the colony's stands or is planned on: built parts, plans,
 * pieces, and the footprints of houses, mills and great works (build's rows, read as data). */
export function standing(world: WorldState): Set<number> {
  const { map, entities } = world;
  const out = new Set<number>();
  for (let i = 0; i < map.built.length; i += 1) if (map.built[i]) out.add(i);
  for (const t of ['plan', 'furniture'])
    for (const r of entities[t] ?? [])
      if (!r['z']) out.add((r['y'] as number) * map.width + (r['x'] as number));
  for (const t of ['house', 'mill', 'bigwork'])
    for (const r of entities[t] ?? []) addRect(out, map.width, r);
  return out;
}

/** Adds the footprint of row `r` (its `x`, `y`, `w`, `h`). */
function addRect(out: Set<number>, width: number, r: Readonly<Record<string, unknown>>): void {
  const [x, y] = [(r['x'] as number) ?? 0, (r['y'] as number) ?? 0];
  const [w, h] = [(r['w'] as number) ?? 0, (r['h'] as number) ?? 0];
  for (let yy = y; yy < y + h; yy += 1)
    for (let xx = x; xx < x + w; xx += 1) out.add(yy * width + xx);
}

/** How many of the 25 tiles round `i` pass `test` (off the map counts as not). */
function round(world: WorldState, i: number, test: (j: number) => boolean): number {
  const { width, height } = world.map;
  const [x, y] = [i % width, Math.floor(i / width)];
  let n = 0;
  for (let dy = -2; dy <= 2; dy += 1)
    for (let dx = -2; dx <= 2; dx += 1) {
      const [xx, yy] = [x + dx, y + dy];
      if (xx >= 0 && yy >= 0 && xx < width && yy < height && test(yy * width + xx)) n += 1;
    }
  return n;
}

const apartBy = (w: number, a: number, b: number): number =>
  Math.max(Math.abs((a % w) - (b % w)), Math.abs(Math.floor(a / w) - Math.floor(b / w)));

/** The bank tiles a flood over `under` takes, each with the river tile left as sand across from
 * it (the river creeps, no wider), outside `held`; tested one by one so the river still reaches.
 * A bank with no sand to leave across from it stands. */
export function creepOf(
  world: WorldState,
  content: EngineContent,
  under: readonly number[],
  held: ReadonlySet<number>,
): { take: number[]; sand: number[] } {
  const map = world.map;
  const w = map.width;
  const g = content.seasons.river.great;
  const isRiver = (j: number) => map.water[j] === RIVER;
  const dry = (j: number) => !map.water[j];
  const outside = under
    .filter((i) => !held.has(i) && sides(map.width, map.height, i).some(isRiver))
    .map((i) => ({ i, n: round(world, i, isRiver) }))
    .filter((c) => c.n >= g.around)
    .sort((a, b) => b.n - a.n || a.i - b.i);
  const water = Uint8Array.from(map.water);
  const take: number[] = [];
  const sand: number[] = [];
  for (const { i } of outside) {
    if (take.some((t) => apartBy(w, t, i) <= g.apart)) continue;
    water[i] = RIVER;
    const inside = innerOf(world, i, held, (j) => round(world, j, dry), g.sand, water);
    if (inside >= 0) water[inside] = 0;
    if (inside >= 0 && stillReaches(map, water)) {
      take.push(i);
      sand.push(inside);
      continue;
    }
    water[i] = map.water[i]!;
    if (inside >= 0) water[inside] = RIVER;
  }
  return { take, sand };
}

/** The river tile across from bank tile `t` with the most dry ground round it (at least `least`),
 * within 3 tiles and not beside it, beside dry ground, outside `held`; -1 for none. */
function innerOf(
  world: WorldState,
  t: number,
  held: ReadonlySet<number>,
  dryRound: (j: number) => number,
  least: number,
  water: Uint8Array,
): number {
  const map = world.map;
  const w = map.width;
  let best = -1;
  let most = least - 1;
  const [x, y] = [t % w, Math.floor(t / w)];
  for (let yy = Math.max(0, y - 3); yy <= Math.min(map.height - 1, y + 3); yy += 1)
    for (let xx = Math.max(0, x - 3); xx <= Math.min(w - 1, x + 3); xx += 1) {
      const j = yy * w + xx;
      if (water[j] !== RIVER || held.has(j) || apartBy(w, j, t) <= 1) continue;
      if (!sides(w, map.height, j).some((k) => !water[k])) continue;
      const n = dryRound(j);
      if (n > most) [best, most] = [j, n];
    }
  return best;
}

/** Steps along the river (and lakes) from where it leaves the map; -1 off it. */
export function chainage(map: WorldState['map'], water: Uint8Array): Int32Array {
  const { width, height } = map;
  const d = new Int32Array(width * height).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < width * height; i += 1) {
    const [x, y] = [i % width, Math.floor(i / width)];
    if (water[i] === RIVER && (x === 0 || y === 0 || x === width - 1 || y === height - 1)) {
      d[i] = 0;
      queue.push(i);
    }
  }
  for (let k = 0; k < queue.length; k += 1)
    for (const j of sides(width, height, queue[k]!))
      if ((water[j] === RIVER || water[j] === LAKE) && d[j]! < 0) {
        d[j] = d[queue[k]!]! + 1;
        queue.push(j);
      }
  return d;
}

/** Labels spread from every river tile over flooded ground (`from` the origin, `steps` out,
 * `back` the tile before); where two meet, the cut across and the river it skips. */
interface Spread {
  from: Int32Array;
  steps: Int16Array;
  back: Int32Array;
  best?: { save: number; a: number; b: number };
}

/** Spreads the labels out to half a neck and keeps the meeting that skips the most river. */
function spreadOver(
  map: WorldState['map'],
  d: Int32Array,
  wet: ReadonlySet<number>,
  held: ReadonlySet<number>,
  dials: { neck: number; skip: number },
): Spread {
  const n = map.width * map.height;
  const out: Spread = {
    from: new Int32Array(n).fill(-1),
    steps: new Int16Array(n),
    back: new Int32Array(n).fill(-1),
  };
  const { from, steps, back } = out;
  const queue: number[] = [];
  for (let i = 0; i < n; i += 1)
    if (map.water[i] === RIVER && d[i]! >= 0) {
      from[i] = i;
      queue.push(i);
    }
  const half = Math.floor(dials.neck / 2) + 1;
  for (let k = 0; k < queue.length; k += 1) {
    const i = queue[k]!;
    for (const j of sides(map.width, map.height, i)) {
      if (map.water[j] || !wet.has(j) || held.has(j)) continue;
      if (from[j]! < 0 && steps[i]! < half) {
        [steps[j], from[j], back[j]] = [steps[i]! + 1, from[i]!, i];
        queue.push(j);
      } else if (from[j]! >= 0) meet(out, d, i, j, dials);
    }
  }
  return out;
}

/** Two labels meet across `i`, `j`: kept if the cut is a neck and skips more than the best. */
function meet(
  out: Spread,
  d: Int32Array,
  i: number,
  j: number,
  dials: { neck: number; skip: number },
): void {
  const cut = out.steps[i]! + out.steps[j]! + 1;
  const save = Math.abs(d[out.from[i]!]! - d[out.from[j]!]!) - cut;
  if (cut <= dials.neck + 1 && save >= dials.skip && save > (out.best?.save ?? -1))
    out.best = { save, a: i, b: j };
}

/** The best neck the flood over `wet` covers: the land tiles of its cut and the river tiles it
 * skips (to be a pond), or undefined. */
export function neckOf(
  world: WorldState,
  content: EngineContent,
  wet: ReadonlySet<number>,
  held: ReadonlySet<number>,
): { cut: number[]; pond: number[] } | undefined {
  const map = world.map;
  const d = chainage(map, map.water);
  const { from, back, best } = spreadOver(map, d, wet, held, content.seasons.river.great);
  if (!best) return undefined;
  const cut: number[] = [];
  for (const start of [best.a, best.b])
    for (let t = start; t >= 0 && map.water[t] !== RIVER; t = back[t]!) cut.push(t);
  const [lo, hi] = [d[from[best.a]!]!, d[from[best.b]!]!].sort((p, q) => p - q);
  return { cut, pond: stretchOf(map, d, lo!, hi!, [from[best.a]!, from[best.b]!]) };
}

/** River tiles joined to `ends` through river tiles whose chainage lies between `lo` and `hi`. */
function stretchOf(
  map: WorldState['map'],
  d: Int32Array,
  lo: number,
  hi: number,
  ends: number[],
): number[] {
  const seen = new Set<number>();
  const queue = [...ends];
  for (let k = 0; k < queue.length; k += 1)
    for (const j of sides(map.width, map.height, queue[k]!)) {
      if (seen.has(j) || map.water[j] !== RIVER || d[j]! <= lo || d[j]! >= hi) continue;
      seen.add(j);
      queue.push(j);
    }
  return [...seen];
}

const kindOf = (content: EngineContent, id: string): number =>
  content.terrain.kinds.findIndex((k) => k.id === id);

/** At a great flood's top (`top`, its line), `above` cm over the banks: the banks it takes, the
 * sand it leaves, a neck it cuts, each with a line; the corridor is worked out anew. */
export function greatFlood(
  ctx: SystemContext,
  corridor: Corridor,
  above: number,
  top: number,
  banks: ReadonlyMap<number, number>,
): void {
  const { world, content, state } = ctx;
  const held = standing(world);
  const under = underWater(world.map, corridor, above, banks);
  const shallow = kindOf(content, 'water-shallow');
  const { take, sand } = creepOf(world, content, under, held);
  let moved = 0;
  if (take.length) {
    const line = ctx.emit('weather.bankTaken', {
      causes: [top],
      data: { tiles: take.length, sand: sand.length },
    });
    for (const i of take) setWater(ctx, i, RIVER, shallow, line);
    for (const i of sand) setWater(ctx, i, 0, kindOf(content, 'sand'), line);
    for (const i of take) world.map.wet[i] = state['spate'] ? 1 : 0;
    moved = line;
  }
  moved = cutNeck(ctx, new Set(underWater(world.map, corridor, above, banks)), held, top) || moved;
  if (!moved) return;
  state['moved'] = moved;
  forgetCorridor(content, world.map, corridor);
}

/** A neck the flood covers is cut, if any, keeping the river reaching; its line, or 0. */
function cutNeck(ctx: SystemContext, wet: Set<number>, held: Set<number>, top: number): number {
  const { world, content, state } = ctx;
  const map = world.map;
  const found = neckOf(world, content, wet, held);
  if (!found) return 0;
  const water = Uint8Array.from(map.water);
  for (const i of found.cut) water[i] = RIVER;
  for (const i of found.pond) water[i] = LAKE;
  if (!stillReaches(map, water)) return 0;
  const at = found.cut[0]!;
  const line = ctx.emit('weather.cutOff', {
    causes: [top],
    data: {
      ...{ x: at % map.width, y: Math.floor(at / map.width) },
      ...{ tiles: found.cut.length, pond: found.pond.length },
    },
  });
  const shallow = kindOf(content, 'water-shallow');
  for (const i of found.cut) setWater(ctx, i, RIVER, shallow, line);
  for (const i of found.pond) setWater(ctx, i, LAKE, map.tiles[i]!, line);
  for (const i of found.cut) map.wet[i] = state['spate'] ? 1 : 0;
  return line;
}
