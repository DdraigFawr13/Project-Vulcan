// Opened caves and what lives in them (V-434 q1): each `map.opened` line that found a cave is
// measured by its cave floor joined edge to edge. Under `least` tiles it holds old bones; the
// rest get the biggest beast that fits, and an afanc once flood water reaches one that is quiet.
// Also the ground about a den: what lies outside it, what lies beyond, and where nobody digs.
import {
  cheb,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type LevelState,
  type WorldState,
} from '../core/index.ts';
import { addEntity, tableOf } from '../entity/index.ts';
import { linesAfter } from '../log/index.ts';
import { layerEpoch, tileKind } from '../map/index.ts';
import { greenOf } from '../build/index.ts';
import { reachFrom, walkAt } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { breachNow, caveWalls, densOf, wallsOrdered } from './tables.ts';

/** The tiles beside `i` by an edge, on a map `W` by `H`. */
export function sidesOf(i: number, W: number, H: number): number[] {
  const [x, y] = [i % W, Math.floor(i / W)];
  const out: number[] = [];
  if (y > 0) out.push(i - W);
  if (x > 0) out.push(i - 1);
  if (x < W - 1) out.push(i + 1);
  if (y < H - 1) out.push(i + W);
  return out;
}

/** Every tile joined to `from` edge to edge through tiles that are `ok`. */
function flood(from: Iterable<number>, W: number, H: number, ok: (i: number) => boolean) {
  const seen = new Set<number>(from);
  for (const i of seen) for (const j of sidesOf(i, W, H)) if (ok(j)) seen.add(j);
  return seen;
}

/** The caves opened by a line at (x, y) on level `z`: each its cave-floor tiles in order. */
function cavesAt(world: WorldState, content: EngineContent, x: number, y: number, z: number) {
  const { width: W, height: H, levels } = world.map;
  const layer = levels[z - 1];
  const kind = content.terrain.generator.underground.caves.kind;
  const cave = tileKind(content, kind);
  const is = (i: number) => layer?.tiles[i] === cave && !!layer.known[i];
  const caves: number[][] = [];
  for (let dy = -1; dy <= 1; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      const [cx, cy] = [x + dx, y + dy];
      const i = cy * W + cx;
      if (cx < 0 || cy < 0 || cx >= W || cy >= H || !is(i)) continue;
      if (!caves.some((c) => c.includes(i)))
        caves.push([...flood([i], W, H, is)].sort((a, b) => a - b));
    }
  return caves;
}

/** How many cave-floor tiles are joined to `i` on level `z`, whether or not anyone knows of them. */
export function caveAbout(world: WorldState, z: number, i: number): number {
  const { width: W, height: H, levels } = world.map;
  const tiles = levels[z - 1]!.tiles;
  return flood([i], W, H, (j) => tiles[j] === tiles[i]).size;
}

/** Reads the new lines for caves opened, and settles what lives in each. */
export function noteCaves(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const fresh = linesAfter(world.log, state['seen'] ?? 0);
  if (!fresh.length) return;
  state['seen'] = fresh.at(-1)!.id;
  const W = world.map.width;
  for (const e of fresh) {
    if (e.type !== 'map.opened' || typeof e.data['x'] !== 'number') continue;
    // Water found beside a cave already known tells nothing new of the cave.
    if (!String(e.data['what']).includes('cave')) continue;
    const z = e.data['level'] as number;
    let lived = false;
    const caves = cavesAt(world, content, e.data['x'], e.data['y'] as number, z);
    for (const tiles of caves) {
      const held = densOf(world).some(
        (d) => d['z'] === z && (d['tiles'] as number[]).some((i) => tiles.includes(i)),
      );
      if (held) {
        lived = true;
        continue;
      }
      // The old dark of the deepest level holds no beast: it wakes the dead (host, V-434 q4).
      if (z === content.terrain.generator.underground.depth && tiles.length >= content.below.old) {
        lived = true;
        // Once: the halls down there are one old dark, awake already.
        if (state['woke']) continue;
        state['woke'] = 1;
        ctx.emit('below.woke', { causes: [e.id], data: { level: z, tiles: tiles.length } });
        continue;
      }
      const def = content.below.beasts.filter((b) => !b.flood && tiles.length >= b.from).at(-1);
      if (!def) continue;
      lived = true;
      addEntity(world, 'den', {
        ...{ x: tiles[0]! % W, y: Math.floor(tiles[0]! / W), z, size: tiles.length, tiles },
        ...{
          line: e.id,
          beast: def.id,
          left: ctx.rng().between(def.count[0]!, def.count[1]!),
          state: 'quiet',
        },
        ...{ flood: 0, hurt: 0 },
      });
    }
    if (caves.length && !lived) ctx.emit('below.bones', { causes: [e.id], data: { level: z } });
  }
}

/** Daily: flood water that has reached a quiet cave big enough brings the beast of the flood. */
export function floodedCaves(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (world.tick % TICKS_PER_DAY) return;
  const def = content.below.beasts.find((b) => b.flood);
  const wet = tableOf(world, 'flood').filter((f) => f['state'] === 'wet');
  if (!def || !wet.length) return;
  const W = world.map.width;
  const { reach } = content.seasons.under.flood;
  for (const d of densOf(world)) {
    if (d['state'] !== 'quiet' || d['beast'] === def.id || (d['size'] as number) < def.from)
      continue;
    if (breachNow(world)?.['den'] === d.id) continue;
    const near = (f: EntityRow) =>
      f['z'] === d['z'] &&
      (d['tiles'] as number[]).some(
        (i) =>
          cheb({ x: f['x'] as number, y: f['y'] as number }, { x: i % W, y: Math.floor(i / W) }) <=
          reach,
      );
    const by = wet.find(near);
    if (by)
      Object.assign(d, {
        flood: by['line'],
        hurt: 0,
        beast: def.id,
        left: ctx.rng().between(def.count[0]!, def.count[1]!),
        state: 'quiet',
      });
  }
}

/** The ground of a level about its caves that are held (a breach, or walls up or ordered). */
export interface Ground {
  /** The caves' own tiles and whatever is reached only through them. */
  inside: ReadonlySet<number>;
  /** What the ways up reach without crossing a held cave. */
  outside: ReadonlySet<number>;
  /** Where nobody digs: `inside` and the rock right round it. */
  shut: ReadonlySet<number>;
}

const NONE: Ground = { inside: new Set(), outside: new Set(), shut: new Set() };
/** Each level's grounds as last worked out, by the caves held; dropped when the level changes. */
const grounds = new WeakMap<LevelState, { epoch: number; by: Map<string, Ground> }>();

/** Whether den `d` is held now: a breach from it, or its walls up or ordered up. */
const held = (world: WorldState, d: EntityRow): boolean =>
  d['state'] === 'walled' ||
  breachNow(world)?.['den'] === d.id ||
  (d['state'] === 'quiet' && wallsOrdered(world));

/** The ground about level `z`'s held caves; kept until the level or what is held changes. */
export function heldGround(world: WorldState, content: EngineContent, z: number): Ground {
  const layer = world.map.levels[z - 1];
  const dens = layer ? densOf(world).filter((d) => d['z'] === z && held(world, d)) : [];
  if (!layer || !dens.length) return NONE;
  return keptGround(world, content, z, dens);
}

/** `groundAbout`, worked out once for each state of the level. */
function keptGround(world: WorldState, content: EngineContent, z: number, dens: EntityRow[]) {
  const layer = world.map.levels[z - 1]!;
  const epoch = layerEpoch(layer);
  let kept = grounds.get(layer);
  if (kept?.epoch !== epoch) grounds.set(layer, (kept = { epoch, by: new Map() }));
  const key = dens.map((d) => d.id).join();
  const ground = kept.by.get(key) ?? groundAbout(world, content, z, dens);
  kept.by.set(key, ground);
  return ground;
}

/** The ground of level `z` with the caves of `dens` held. */
function groundAbout(world: WorldState, content: EngineContent, z: number, dens: EntityRow[]) {
  const map = world.map;
  const layer = map.levels[z - 1]!;
  const [W, H] = [map.width, map.height];
  const caves = new Set(dens.flatMap((d) => d['tiles'] as number[]));
  const walk = (i: number) => walkAt(content, map, z, i) > 0;
  const { stairsUp, stairs, shaft } = content.terrain.generator.underground;
  const ways = [stairsUp, stairs, shaft].map((k) => tileKind(content, k));
  const feet: number[] = [];
  for (let i = 0; i < layer.tiles.length; i += 1) if (ways.includes(layer.tiles[i]!)) feet.push(i);
  const outside = flood(feet, W, H, (i) => walk(i) && !caves.has(i));
  const inside = flood(caves, W, H, (i) => walk(i) && !outside.has(i));
  const shut = new Set(inside);
  for (const i of inside) for (const j of sidesOf(i, W, H)) if (!outside.has(j)) shut.add(j);
  return { inside, outside, shut };
}

/** The tiles nobody digs at below, as packed nodes: held caves, what lies beyond, their rock. */
export function shutNodes(world: WorldState, content: EngineContent): number[] {
  const map = world.map;
  const out: number[] = [];
  map.levels.forEach((layer, k) => {
    if (!layer) return;
    for (const i of heldGround(world, content, k + 1).shut)
      out.push((k + 1) * map.width * map.height + i);
  });
  // A cave's walls, left standing as they are taken down, are nobody's rock to dig.
  for (const w of caveWalls(world))
    if (w['state'] !== 'plan')
      out.push(
        ((w['z'] as number) * map.height + (w['y'] as number)) * map.width + (w['x'] as number),
      );
  return out;
}

/** The tiles of level `z` lost behind walls or being walled: no dig is planned through them. */
export const lostTiles = (
  world: WorldState,
  content: EngineContent,
  z: number,
): ReadonlySet<number> =>
  densOf(world).some(
    (d) =>
      d['z'] === z && (d['state'] === 'walled' || (d['state'] === 'quiet' && wallsOrdered(world))),
  )
    ? heldGround(world, content, z).shut
    : NONE.shut;

/** Whether no way leads from the green into cave `d`: it lies behind another's walls, or a fall. */
export function cutOff(world: WorldState, content: EngineContent, d: EntityRow): boolean {
  const { map } = world;
  const reach = reachFrom(content, map, greenOf(world));
  const at = (i: number) => ({
    x: i % map.width,
    y: Math.floor(i / map.width),
    z: d['z'] as number,
  });
  return !(d['tiles'] as number[]).some((i) => reach(at(i)));
}

/** The cave tiles of `d` that open onto ground outside every cave with something in it, each with
 * the outside tile: a cave reached only through another has none, for that one's walls shut it. */
export function gapsOf(world: WorldState, content: EngineContent, d: EntityRow) {
  const map = world.map;
  const z = d['z'] as number;
  const lived = densOf(world).filter((x) => x['z'] === z && x['state'] !== 'empty');
  const { outside } = keptGround(world, content, z, lived);
  const gaps: { tile: number; from: number }[] = [];
  for (const i of d['tiles'] as number[]) {
    if (!walkAt(content, map, z, i)) continue;
    const from = sidesOf(i, map.width, map.height).find((j) => outside.has(j));
    if (from !== undefined) gaps.push({ tile: i, from });
  }
  return gaps;
}
