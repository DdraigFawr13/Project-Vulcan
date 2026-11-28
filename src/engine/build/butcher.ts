// The butcher's yard (6D Slice 2, GROWING_TOWN "Work by its ground", V-247): once the midden
// stands, the colony sets aside a yard beside it, in the smelly quarter, the tile within
// `town.butcher.near` of the midden on flat dry open ground that keeps most from homes and is
// nearest the green. From then on a kill lies whole (wild `killAnimal`), haulers drag it there in
// one trip and dress it (band haul.ts); its offal goes a few steps to the midden, its meat and hide
// on to the stores. Nobody is sent and nothing is placed (V-041). Sited once, never sent back.
// The `yard` table is the fact home for the slice's yards (kind `butcher`; clay and lime yards
// follow).
import { TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import { dryAt, freeTile } from '../goods/index.ts';
import { bareKnown } from '../map/index.ts';
import { reachFrom, walkAt, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { dirFrom } from './houses.ts';
import { middensOf } from './midden.ts';
import { quarterOf } from './quarter.ts';

export const BUTCHER_TABLES: Schemas = {
  /** A yard the colony set aside: `kind` (`butcher`, `clay`, `lime`), its tile (a clay or lime
   * yard's kiln's top-left), the line that sited it and its kiln's `station` row (yards.ts). */
  yard: { kind: 'text', x: 'int', y: 'int', line: 'event', station: 'entity' },
};

/** Every yard sited. */
export const yardsOf = (world: WorldState): EntityRow[] => world.entities['yard'] ?? [];

/** The butcher's yard, if one is sited: its tile and line. */
export function butcherYard(world: WorldState): (Spot & { line: number }) | undefined {
  const y = yardsOf(world).find((r) => r['kind'] === 'butcher');
  return y && { x: y['x'] as number, y: y['y'] as number, z: 0, line: y['line'] as number };
}

/** The yard's tile beside the midden, or undefined when none fits. */
function siteYard(ctx: SystemContext, green: Spot, midden: Spot): Spot | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const near = content.town.butcher.near;
  const homes = quarterOf(world, content);
  const reach = reachFrom(content, map, green);
  const found: { at: Spot; score: number }[] = [];
  for (let y = midden.y - near; y <= midden.y + near; y += 1)
    for (let x = midden.x - near; x <= midden.x + near; x += 1) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      if (x === midden.x && y === midden.y) continue;
      const i = y * map.width + x;
      if (!bareKnown(map, i) || walkAt(content, map, 0, i) !== 1 || !dryAt(content, map, i))
        continue;
      const out = Math.max(Math.abs(x - green.x), Math.abs(y - green.y));
      found.push({ at: { x, y, z: 0 }, score: out + homes(x, y) });
    }
  found.sort((a, b) => a.score - b.score || a.at.y - b.at.y || a.at.x - b.at.x);
  return found.find((f) => freeTile(world, content, f.at.x, f.at.y) && reach(f.at))?.at;
}

/** Hourly: once the midden stands and no butcher's yard does, site one beside it. A search that
 * finds no tile waits a day. */
export function planButcher(ctx: SystemContext, green: Spot): void {
  const { world, state } = ctx;
  const midden = middensOf(world)[0];
  if (!midden || butcherYard(world)) return;
  if (state['butcherTried'] && world.tick < state['butcherTried'] + TICKS_PER_DAY) return;
  const at = siteYard(ctx, green, midden);
  if (!at) {
    state['butcherTried'] = world.tick;
    return;
  }
  const line = ctx.emit('build.butcherSited', {
    causes: [midden.line].filter((c) => c > 0),
    data: {
      far: Math.max(Math.abs(at.x - green.x), Math.abs(at.y - green.y)),
      dir: dirFrom(green, { x: at.x, y: at.y, w: 1, h: 1 }),
    },
  });
  addEntity(world, 'yard', { kind: 'butcher', x: at.x, y: at.y, line, station: 0 });
}
