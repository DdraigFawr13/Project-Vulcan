// Raiders coming in are foes (P8 Slice 5, V-381): the bell, the guard, the gate and the fight's
// look see them as they see a wolf away from its den. A raider is a row of the raid module's
// `raider` table, read here by name so the fight's side needs no import of the raid module.
import type { EntityRow, WorldState } from '../core/index.ts';
import { tableOf } from '../entity/index.ts';

/** The raiders in the valley now, coming in for the store (state `in`). */
export const raidersIn = (world: WorldState): EntityRow[] =>
  tableOf(world, 'raider').filter((r) => r['state'] === 'in');
