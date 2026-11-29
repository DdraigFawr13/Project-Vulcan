// The hermit's cell (6E Slice 4, V-262 q1 A): one a hermit. Entity `dark.ts` reads it as data
// (`cellOf`, `inCell`) for the people who bed, warm and count them.
import type { EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const CELL_TABLES: Schemas = {
  /** A cell: whose, where (its words, as "wood north of the green"), the line it was chosen with
   * and why ("low in spirits 30 days"), minutes of free time put into it, the line it was built
   * with (0 while building), the tick chosen, and the tick it was left (0 while lived in). */
  cell: {
    ...{ person: 'entity', x: 'int', y: 'int', where: 'text', line: 'event', why: 'text' },
    ...{ work: 'int', built: 'event', since: 'int', ended: 'int' },
  },
};

/** Every cell, lived in or left. */
export const cellsOf = (world: WorldState): EntityRow[] => world.entities['cell'] ?? [];
