// Raiders coming in and beasts up from below are foes (P8 Slices 5 and 7, V-381, V-434): the bell,
// the guard, the gate and the fight's look see them as they see a wolf away from its den. Both are
// rows of their modules' tables (raid `raider`, below `cavebeast`), read here by name so the
// fight's side needs no import of either.
import type { EntityRow, WorldState } from '../core/index.ts';
import { tableOf } from '../entity/index.ts';

const coming = (world: WorldState, table: string): EntityRow[] =>
  tableOf(world, table).filter((r) => r['state'] === 'in');

/** The raiders and the beasts from below on the surface now, coming in (state `in`). */
export const foesIn = (world: WorldState): EntityRow[] => [
  ...coming(world, 'raider'),
  ...coming(world, 'cavebeast').filter((b) => b['z'] === 0),
];

/** The party foe `r` of `foesIn` came with: a number of its own for each coming, the line that
 * said they came, and what they are (a raider's home, or none for beasts). */
export function partyOf(world: WorldState, r: EntityRow): { key: number; line: number } {
  if (r['raid'] !== undefined) {
    const raid = tableOf(world, 'raid').find((x) => x.id === r['raid']);
    return { key: r['raid'] as number, line: (raid?.['line'] as number) || 0 };
  }
  const up = (tableOf(world, 'breach').find((x) => x.id === r['breach'])?.['up'] as number) || 0;
  return { key: up, line: up };
}
