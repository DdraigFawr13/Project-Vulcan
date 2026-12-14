// Wading a river in spate (6F Slice 1, V-275, mock-up q3; spec form q3): paths never cross the
// river in spate, so a grown-up cut off from their bed at dusk by it, with a crossing in reach
// (a bank on their side whose far bank leads home), walks to that bank and wades it. Most get
// over; some are swept down and hurt; a few drown. Children never try; they sleep where they are.
// Each crossing has a line naming why they tried, citing the spate.
import { WATER, streamFor, type EntityRow } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { die, wound } from '../health/index.ts';
import { canReach, walkAt, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { corridorOf } from '../weather/index.ts';
import { same, spotOf, walkTo } from '../band/index.ts';

const RIVER = WATER.indexOf('river');
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

interface Crossing {
  bank: Spot;
  land: Spot;
}

/** The far bank straight across from river tile `r` going (dx, dy), or undefined. */
function farBank(ctx: SystemContext, r: number, dx: number, dy: number): Spot | undefined {
  const map = ctx.world.map;
  const [x, y] = [r % map.width, Math.floor(r / map.width)];
  for (let k = 1; k <= 8; k += 1) {
    const [lx, ly] = [x + dx * k, y + dy * k];
    if (lx < 0 || ly < 0 || lx >= map.width || ly >= map.height) return undefined;
    const i = ly * map.width + lx;
    if (map.water[i] === RIVER) continue;
    return walkAt(ctx.content, map, 0, i) ? { x: lx, y: ly, z: 0 } : undefined;
  }
  return undefined;
}

/** The nearest crossing of the river from `p` that leads to `to`, within `crossing.reach`. */
function crossingFor(ctx: SystemContext, p: EntityRow, to: Spot): Crossing | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const from = spotOf(p);
  let best: Crossing | undefined;
  let far = content.seasons.river.crossing.reach + 1;
  for (const r of corridorOf(content, map).river) {
    const [x, y] = [r % map.width, Math.floor(r / map.width)];
    const d = Math.max(Math.abs(x - from.x), Math.abs(y - from.y));
    if (d >= far) continue;
    for (const [dx, dy] of DIRS) {
      const bank = { x: x - dx, y: y - dy, z: 0 };
      const b = bank.y * map.width + bank.x;
      if (map.water[b] || !walkAt(content, map, 0, b)) continue;
      const land = farBank(ctx, r, dx, dy);
      if (!land || !canReach(content, map, from, bank) || !canReach(content, map, land, to))
        continue;
      [best, far] = [{ bank, land }, d];
    }
  }
  return best;
}

/** At bedtime, cut off from `bed` by the river in spate: a grown-up sets off to wade it (or
 * wades it now, on its bank). False when they do not try. */
export function wadeHome(ctx: SystemContext, p: EntityRow, bed: Spot): boolean {
  const { world, content } = ctx;
  if (!world.systems['weather']?.['spate'] || p['z'] !== 0 || !grown(world, content, p))
    return false;
  const crossing = crossingFor(ctx, p, bed);
  if (!crossing) return false;
  if (same(crossing.bank, spotOf(p))) {
    wade(ctx, p, crossing);
    return true;
  }
  if (!walkTo(ctx, p, crossing.bank)) return false;
  p['doing'] = 'wade';
  return true;
}

/** Into the river: over, swept down and hurt, or drowned. */
function wade(ctx: SystemContext, p: EntityRow, c: Crossing): void {
  const { world, content } = ctx;
  const dials = content.seasons.river.crossing;
  const rng = streamFor(world, 'river');
  // The spate's line, else the weather spell behind it: never line 0 (V-318).
  const w = world.systems['weather'];
  const spate = ((w?.['spateLine'] as number) || (w?.['spell'] as number)) ?? 0;
  const data = { name: p['name'] as string, why: dials.why };
  const swept = rng.chance(dials.swept);
  if (swept && rng.chance(dials.drown)) {
    const line = ctx.emit('people.sweptAway', {
      causes: [spate].filter((l) => l > 0),
      actors: [p.id],
      data,
    });
    die(ctx, p, dials.drowned, [line]);
    return;
  }
  Object.assign(p, { ...c.land, path: [], doing: '' });
  const line = ctx.emit(swept ? 'people.sweptDown' : 'people.waded', {
    causes: [spate].filter((l) => l > 0),
    actors: [p.id],
    data,
  });
  if (!swept) return;
  const part = rng.pick(content.health.parts.map((q) => q.id));
  const hurt = { part, kind: 'crush', severity: 'light', what: dials.what, where: 'river' };
  wound(ctx, p, { ...hurt, place: 'in' }, [line], false);
}
