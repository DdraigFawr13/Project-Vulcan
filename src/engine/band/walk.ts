// Walking (P2.3): each minute a person on a way gains stride and takes the next step once the
// stride covers its cost, so shallow water and marsh slow them. A way blocked since it was found
// (a tree that fell across it, ice that thawed) is found again from where they stand. Someone the
// ice thawed under first wades or swims out to the nearest ground, a tile every `walking.wade` minutes. Someone
// with nothing to do strolls to a tile near the camp and stands a while; P2.2 and P2.4 give them
// reasons to go somewhere instead. Steps are state, never ledger lines (V-036); since P5.10 each
// step onto open surface ground wears it (map `tread`).
import { WATER, type EntityRow } from '../core/index.ts';
import { charmHeld } from '../entity/index.ts';
import { markPercent } from '../health/index.ts';
import { see, tread } from '../map/index.ts';
import { findPath, pack, stepCost, unpack, walkAt, wayAshore, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The fields each person row carries for walking. */
export const WALK_FIELDS = {
  /** The nodes still to step onto, in order; the last is where they are going. */
  path: 'ints',
  /** Stride gathered towards the next step, in tenths of a straight step. */
  stride: 'int',
  /** Minutes left standing before an idle person strolls again. */
  rest: 'int',
} as const;

const spotOf = (p: EntityRow): Spot => ({
  x: p['x'] as number,
  y: p['y'] as number,
  z: p['z'] as number,
});

/** Sets a person off towards `to`; false (and standing still) when there is no way there now. */
export function walkTo(ctx: SystemContext, p: EntityRow, to: Spot): boolean {
  const path = findPath(ctx.content, ctx.world.map, spotOf(p), to);
  p['path'] = path ?? [];
  p['stride'] = 0;
  return path !== undefined;
}

/** Whether surface tile `i` has a built part other than a road on it. */
function floored(ctx: SystemContext, i: number): boolean {
  const built = ctx.world.map.built[i]!;
  return !!built && ctx.content.buildings.parts[built - 1]?.kind !== 'road';
}

/** The stride a minute gains: a lame leg (P5.6) walks slower, its fraction spread over minutes,
 * and so does a hauler dragging a kill whole (6D Slice 2, `town.butcher.drag` per cent). */
function strideGain(ctx: SystemContext, p: EntityRow): number {
  const speed = ctx.content.terrain.walking.speed;
  const drag = p['job'] === 'haul' && p['task'] === 'drag' ? ctx.content.town.butcher.drag : 100;
  // An earth-enchanted tool's holder walks a tenth slower (P7 Slice 6, V-343).
  const ench = ctx.content.cunning.enchant;
  const slow = ench.schools[charmHeld(ctx.world, p.id)]?.cost === 'slow' ? ench.slow : 100;
  const pace = (markPercent(ctx.world, ctx.content, p.id, 'walk') * drag * slow) / 10000;
  return pace < 100 ? Math.floor((speed * pace + (ctx.world.tick % 100)) / 100) : speed;
}

/** Whether someone stands on the surface where nobody can stand: water the ice thawed under. */
export function afloat(ctx: SystemContext, p: EntityRow): boolean {
  const map = ctx.world.map;
  return (
    (p['z'] as number) === 0 &&
    !walkAt(ctx.content, map, 0, (p['y'] as number) * map.width + (p['x'] as number))
  );
}

/** A minute in water that can't be stood on: whatever way they had is dropped, and every
 * `walking.wade` minutes they get a tile nearer the nearest ground through the water. Counted by
 * the clock, not by stride, since whatever they were about re-sets their stride each minute. */
function wadeOut(ctx: SystemContext, p: EntityRow): void {
  p['path'] = [];
  p['stride'] = 0;
  if (ctx.world.tick % ctx.content.terrain.walking.wade !== 0) return;
  const way = wayAshore(ctx.content, ctx.world.map, spotOf(p));
  if (!way?.length) return;
  const next = unpack(ctx.world.map, way[0]!);
  p['x'] = next.x;
  p['y'] = next.y;
}

/** One minute of walking for someone of the band, and the line the minute they come out of water
 * the ice thawed under them: it cites what made the tile (the day's ice line, weather.ts). */
export function walkOrWade(ctx: SystemContext, p: EntityRow): void {
  const map = ctx.world.map;
  const i = (p['y'] as number) * map.width + (p['x'] as number);
  const wet = afloat(ctx, p);
  stepAlong(ctx, p);
  const water = WATER[map.water[i] ?? 0];
  if (!wet || !water || afloat(ctx, p)) return;
  const cause = map.tileCauses[i] ?? 0;
  ctx.emit('people.wadedOut', {
    causes: cause > 0 ? [cause] : [],
    actors: [p.id],
    data: { name: p['name'] as string, water },
  });
}

/** One minute of walking for one person: steps taken while the stride covers them. A walker who is
 * not one of the colony (the lord's reeve, 6C) passes `sees` false: what he sees is not known. */
export function stepAlong(ctx: SystemContext, p: EntityRow, sees = true): void {
  const map = ctx.world.map;
  if (afloat(ctx, p)) return wadeOut(ctx, p);
  let path = p['path'] as number[];
  if (!path.length) return;
  let stride = (p['stride'] as number) + strideGain(ctx, p);
  let moved = false;
  while (path.length) {
    const here = pack(map, spotOf(p));
    let cost = stepCost(ctx.content, map, here, path[0]!);
    if (!cost) {
      // The way is blocked now: find it again to the same end, or stop where they are.
      if (!walkTo(ctx, p, unpack(map, path.at(-1)!))) return;
      path = p['path'] as number[];
      if (!path.length) return;
      cost = stepCost(ctx.content, map, here, path[0]!);
    }
    if (stride < cost) break;
    stride -= cost;
    const next = unpack(map, path.shift()!);
    p['x'] = next.x;
    p['y'] = next.y;
    p['z'] = next.z;
    // Footfall wears open ground (P5.10); a floor, door or level below keeps no count.
    const i = next.y * map.width + next.x;
    if (next.z === 0 && !floored(ctx, i)) tread(ctx.content, map, i);
    moved = true;
  }
  p['stride'] = path.length ? stride : 0;
  // What they see from where they stopped stays known (V-205); a scout's counts once home.
  if (sees && moved && (p['z'] as number) === 0)
    see(ctx.content, map, p['x'] as number, p['y'] as number, p['job'] === 'scout');
}

/** An idle person: stand out the rest, then stroll to an open tile near the camp. */
export function wander(ctx: SystemContext, p: EntityRow): void {
  if ((p['path'] as number[]).length) return;
  const rest = p['rest'] as number;
  if (rest > 0) {
    p['rest'] = rest - 1;
    return;
  }
  const map = ctx.world.map;
  const dials = ctx.content.band.wander;
  const rng = ctx.rng();
  const x = map.startX + rng.between(-dials.radius, dials.radius);
  const y = map.startY + rng.between(-dials.radius, dials.radius);
  p['rest'] = rng.between(dials.rest[0]!, dials.rest[1]!);
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return;
  if (!walkAt(ctx.content, map, 0, y * map.width + x)) return;
  walkTo(ctx, p, { x, y, z: 0 });
}
