// Drained marsh (6F Slice 5, V-292 q1, q2, q5): under a land law that allows `drain` (Bend it),
// a new field sited farther from the green than marsh wants that marsh drained: up to
// `shape.drain.tiles` of it, joined to running water, by a ditch dug across it to the water like
// any ditch (`kind` drain). A season after the ditch is dug the marsh is dry ground with the
// marsh's fertility: its willows lie felled as logs, its reed is gone. The ditch silts like every
// ditch; once choked (uncleared a year) the drained ground turns back to marsh a few tiles a day.
import { TICKS_PER_DAY, WATER, type EntityRow } from '../core/index.ts';
import { fieldsOf, fieldTiles, greenOf, landAllows, landSetting, planAt } from '../build/index.ts';
import { removeEntity } from '../entity/index.ts';
import { recordOf } from '../log/index.ts';
import { isKnown, setTile } from '../map/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { sides } from './route.ts';
import { addDitch } from './want.ts';

const RUNNING = new Set(['stream', 'river', 'lake'].map((w) => WATER.indexOf(w as never)));

const kindOf = (ctx: SystemContext, id: string): number =>
  ctx.content.terrain.kinds.findIndex((k) => k.id === id);

/** Chebyshev tiles from the green to tile `i`. */
function fromGreen(ctx: SystemContext, i: number): number {
  const g = greenOf(ctx.world);
  const w = ctx.world.map.width;
  return Math.max(Math.abs((i % w) - g.x), Math.abs(Math.floor(i / w) - g.y));
}

/** The known marsh tile nearest the green closer than `within` tiles, if any (row order on ties). */
function nearestMarsh(ctx: SystemContext, within: number): number | undefined {
  const map = ctx.world.map;
  const marsh = kindOf(ctx, 'marsh');
  const g = greenOf(ctx.world);
  let best: number | undefined;
  for (let y = Math.max(0, g.y - within); y <= Math.min(map.height - 1, g.y + within); y += 1)
    for (let x = Math.max(0, g.x - within); x <= Math.min(map.width - 1, g.x + within); x += 1) {
      const i = y * map.width + x;
      if (map.tiles[i] !== marsh || !isKnown(map, i) || fromGreen(ctx, i) >= within) continue;
      if (best === undefined || fromGreen(ctx, i) < fromGreen(ctx, best)) best = i;
    }
  return best;
}

/** Up to `most` marsh tiles joined to `start`, nearest first, with no plan or building on them. */
function patchFrom(ctx: SystemContext, start: number, most: number): number[] {
  const map = ctx.world.map;
  const marsh = kindOf(ctx, 'marsh');
  const n = map.width * map.height;
  const free = (i: number) =>
    map.tiles[i] === marsh &&
    !map.built[i] &&
    !planAt(ctx.world, i % map.width, Math.floor(i / map.width));
  const out: number[] = [];
  const seen = new Set([start]);
  for (let q = [start], k = 0; k < q.length && out.length < most; k += 1) {
    const i = q[k]!;
    if (!free(i)) continue;
    out.push(i);
    for (const j of sides(map.width, n, i))
      if (!seen.has(j)) {
        seen.add(j);
        q.push(j);
      }
  }
  return out;
}

/** The ditch across `patch`: from a tile beside running water (its `from`) through the patch to
 * the tile farthest from it, water side first; undefined when the patch touches no running water. */
function drainWay(ctx: SystemContext, patch: readonly number[]) {
  const map = ctx.world.map;
  const n = map.width * map.height;
  const at = new Set(patch);
  const wet = (j: number) => RUNNING.has(map.water[j]!) && !map.wet[j];
  const back = new Map<number, number>();
  const q: number[] = [];
  let from = -1;
  for (const i of patch) {
    const water = sides(map.width, n, i).find(wet);
    if (water === undefined) continue;
    if (from < 0) from = water;
    back.set(i, -1);
    q.push(i);
    break;
  }
  if (from < 0) return undefined;
  for (let k = 0; k < q.length; k += 1)
    for (const j of sides(map.width, n, q[k]!))
      if (at.has(j) && !back.has(j)) {
        back.set(j, q[k]!);
        q.push(j);
      }
  const tiles: number[] = [];
  for (let k = q[q.length - 1]!; k >= 0; k = back.get(k)!) tiles.unshift(k);
  return { from, tiles };
}

/** Whether a drain is still to finish (one at a time); a drain still to dig whose field went is
 * let go first. */
function drainOpen(ctx: SystemContext): boolean {
  const { world } = ctx;
  // A drain still to dig whose field went is let go; one drain open at a time.
  const live = new Set(
    fieldsOf(world)
      .filter((x) => x['state'] !== 'sent')
      .map((x) => x.id),
  );
  const rows = world.entities['ditch'] ?? [];
  for (const d of rows.filter((r) => r['kind'] === 'drain' && r['state'] === 'plan'))
    if (!live.has(d['field'] as number)) removeEntity(world, 'ditch', d.id);
  const open = (world.entities['ditch'] ?? []).some((d) => d['kind'] === 'drain' && !d['drained']);
  return open;
}

/** Once a day: a field sited since yesterday, with marsh nearer the green than any of its tiles,
 * wants that marsh drained (one drain at a time), or a line naming the law that forbids it. */
export function wantDrain(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const fields = fieldsOf(world).filter((f) => f.id > (state['fieldSeen'] ?? 0));
  if (!fields.length) return;
  state['fieldSeen'] = Math.max(...fields.map((f) => f.id));
  const f = fields[fields.length - 1]!;
  if (drainOpen(ctx) || f['state'] === 'sent') return;
  const dial = content.seasons.shape.drain;
  const near = Math.min(dial.reach, ...fieldTiles(f).map((i) => fromGreen(ctx, i)));
  const start = nearestMarsh(ctx, near);
  if (start === undefined) return;
  const w = world.map.width;
  const where = `the field at ${(f['at'] as number) % w}, ${Math.floor((f['at'] as number) / w)}`;
  const law = landSetting(world, content);
  if (!landAllows(world, content, 'drain')) {
    if (state['drainLeft'] === (law?.line ?? 0)) return;
    state['drainLeft'] = law?.line ?? 0;
    ctx.emit('build.drainLeft', {
      causes: [f['line'] as number, law?.line ?? 0].filter((l) => l > 0),
      data: { field: where.replace(/^the/, 'The'), days: law?.s.days ?? '' },
    });
    return;
  }
  const patch = patchFrom(ctx, start, dial.tiles);
  const way = patch.length >= dial.least ? drainWay(ctx, patch) : undefined;
  if (!way) return;
  const [x, y] = [start % w, Math.floor(start / w)];
  const what = `the marsh at ${x}, ${y}`;
  const kind = { kind: 'drain', field: f.id, mill: 0, what, land: patch };
  const data = { field: where, marsh: patch.length, x, y };
  addDitch(ctx, kind, way, 'build.drainWanted', data, [f['line'] as number, law?.line ?? 0]);
}

/** The willows on `tiles` fall as logs (a fallen log where each stood); how many. */
function fellWillows(ctx: SystemContext, tiles: readonly number[]): number {
  const { world, content } = ctx;
  const log = content.features.findIndex((f) => f.kind === 'log') + 1;
  let n = 0;
  for (const i of tiles) {
    const f = world.map.features[i]!;
    if (f && content.features[f - 1]!.kind === 'tree') {
      world.map.features[i] = log;
      n += 1;
    }
  }
  return n;
}

/** Drain `d` a season after its ditch was dug: its marsh is dry ground, each tile citing the line. */
function dryOut(ctx: SystemContext, d: EntityRow): void {
  const { world, content } = ctx;
  const map = world.map;
  const marsh = kindOf(ctx, 'marsh');
  const ground = kindOf(ctx, content.seasons.shape.drain.ground);
  const land = (d['land'] as number[]).filter((i) => map.tiles[i] === marsh && !map.built[i]);
  if (!land.length) {
    d['drained'] = d['dugAt'] as number;
    return;
  }
  const willows = fellWillows(ctx, land);
  const first = land[0]!;
  const line = ctx.emit('build.marshDrained', {
    causes: [d['dugAt'] as number, d['line'] as number].filter((l) => l > 0),
    data: {
      x: first % map.width,
      y: Math.floor(first / map.width),
      tiles: land.length,
      willows: !willows
        ? ''
        : `, its ${willows === 1 ? 'willow' : `${willows} willows`} felled and lying as logs`,
    },
  });
  for (const i of land) setTile(ctx, i % map.width, Math.floor(i / map.width), ground, line);
  d['drained'] = line;
}

/** Once a day: a drain whose ditch has run a season dries its marsh; a choked drain gives its
 * ground back to marsh, `back` free tiles a day (none under a field, plan or building), with one
 * line a choking; cleared, it stops. */
export function tendDrains(ctx: SystemContext): void {
  const { world, content } = ctx;
  const map = world.map;
  const dial = content.seasons.shape.drain;
  const marsh = kindOf(ctx, 'marsh');
  const ground = kindOf(ctx, dial.ground);
  const fielded = new Set(fieldsOf(world).flatMap((f) => fieldTiles(f)));
  for (const d of (world.entities['ditch'] ?? []).filter((r) => r['kind'] === 'drain')) {
    if (d['state'] !== 'dug') continue;
    const dug = recordOf(world, d['dugAt'] as number)?.tick ?? world.tick;
    if (!d['drained']) {
      if (d['fed'] && world.tick >= dug + dial.days * TICKS_PER_DAY) dryOut(ctx, d);
      continue;
    }
    if (d['fed']) {
      d['back'] = 0;
      continue;
    }
    const free = (d['land'] as number[])
      .filter((i) => map.tiles[i] === ground && !fielded.has(i) && !map.built[i])
      .filter((i) => !planAt(world, i % map.width, Math.floor(i / map.width)))
      .reverse()
      .slice(0, dial.back);
    if (!free.length) continue;
    if (!d['back'])
      d['back'] = ctx.emit('build.marshReturned', {
        causes: [d['drained'] as number].filter((l) => l > 0),
        data: { what: d['what'] as string },
      });
    for (const i of free)
      setTile(ctx, i % map.width, Math.floor(i / map.width), marsh, d['back'] as number);
  }
}
