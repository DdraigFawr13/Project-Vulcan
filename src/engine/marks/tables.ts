// Marks on the land (6E Slice 7, V-327): the gibbet and the carved stones this module owns. Graves,
// cairns and ruins are other systems' rows, read here as data (`marksOf`).
import type { EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const MARKS_TABLES: Schemas = {
  /** A gibbet on the green: who hangs there, its tile, the hanging's line and tick, the line they
   * were cut down with a season on (0 while they hang) and the line it came down a year after (0
   * while it stands). */
  gibbet: {
    ...{ person: 'entity', x: 'int', y: 'int', line: 'event', hung: 'int' },
    ...{ down: 'event', fell: 'event' },
  },
  /** A carved stone: the story carved, its tile, the line it was carved with and the year. */
  stone: { story: 'entity', x: 'int', y: 'int', line: 'event', year: 'count' },
};

export const gibbetsOf = (world: WorldState): EntityRow[] => world.entities['gibbet'] ?? [];
export const stonesOf = (world: WorldState): EntityRow[] => world.entities['stone'] ?? [];
