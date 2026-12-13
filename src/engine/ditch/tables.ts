// The ditch system's tables (6F Slice 4, V-291): ditches and the mill's leat, and the water
// carried to the fields this year, by field and person.
import { WATER, yearNow, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';

export const DITCH_TABLES: Schemas = {
  /** A ditch (`kind` ditch, to `field`), a drain through marsh or the mill's pond and leat (`kind`
   * leat, to `mill`): the
   * water tile it runs from, its tiles from the water on, how many are dug, how many silted,
   * `plan` or `dug`, 1 while water can run in it (0 once choked), the lines that wanted and dug
   * it, the first take-up line of its work, and what it runs to, in words. */
  ditch: {
    ...{ kind: 'text', field: 'entity', mill: 'entity', from: 'int', tiles: 'ints' },
    ...{ dug: 'count', silt: 'count', state: 'text', fed: 'int', line: 'event' },
    ...{ dugAt: 'event', said: 'event', what: 'text', water: 'text' },
    // A drain (`kind` drain, 6F Slice 5): the marsh tiles it dries, the line they dried under and
    // the line they began turning back to marsh under (0 while its ditch runs).
    ...{ land: 'ints', drained: 'event', back: 'event' },
  },
  /** Minutes of water carried to `field` by `person` in `year`, the line they took it up on, and
   * 1 once that year's carrying is a memory (V-291 q5). */
  carry: {
    ...{ field: 'entity', person: 'entity', year: 'int', minutes: 'count', line: 'event' },
    remembered: 'int',
  },
};

export const carriesOf = (world: WorldState): EntityRow[] => world.entities['carry'] ?? [];

/** Each hour: an hour of water carried by everyone whose task is watering a field (land
 * water-fields.ts), walks and all, as the mock-up measured it (V-291 q2). */
export function noteCarrying(ctx: SystemContext): void {
  const { world, content } = ctx;
  const year = yearNow(world, content);
  for (const p of world.entities['person'] ?? []) {
    if (p['task'] !== 'water' || p['status'] !== 'alive') continue;
    const field = p['plan'] as number;
    const row = carriesOf(world).find(
      (r) => r['field'] === field && r['person'] === p.id && r['year'] === year,
    );
    if (row) row['minutes'] = (row['minutes'] as number) + 60;
    else
      addEntity(world, 'carry', {
        ...{ field, person: p.id, year, minutes: 60, line: (p['took'] as number) ?? 0 },
        remembered: 0,
      });
  }
}

/** The water a tile belongs to, in words ("stream", "river"). */
export const waterName = (world: WorldState, tile: number): string =>
  WATER[world.map.water[tile]!] || 'water';
