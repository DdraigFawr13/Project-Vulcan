// The rows of outbreaks (P8 Slice 6, V-383) and the reads others make of them.
import type { EntityRow, WorldState } from '../core/index.ts';
import { tableOf, type Schemas } from '../entity/index.ts';

export const OUTBREAK_TABLES: Schemas = {
  /** One outbreak: its illness, the first ill and the line that named them, when it began and when
   * the last case showed, everyone who fell ill of it, those it killed, and its last line (0 while
   * it runs). */
  outbreak: {
    ...{ ill: 'text', first: 'entity', line: 'event', at: 'int', last: 'int' },
    ...{ cases: 'ints', dead: 'ints', over: 'event' },
  },
};

/** The outbreak running now, if any (one at a time). */
export const outbreakNow = (world: WorldState): EntityRow | undefined =>
  tableOf(world, 'outbreak').find((o) => !o['over']);
