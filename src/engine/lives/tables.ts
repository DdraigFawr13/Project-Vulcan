// The lives table and its reads (Phase 8P Slice 6, V-420).
import type { EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';
import { tableOf } from '../entity/index.ts';

export const LIVES_TABLES: Schemas = {
  /** One person's life in short: the line they came by, each moment's ledger line with the entry of
   * lives.json `moments` that made it one (`defs`, side by side), and the line that made the valley
   * tell of them (a byname, song, carved stone or turning point; 0 none). The lines keep their words
   * while the row stands (V-177). */
  life: { person: 'entity', came: 'event', lines: 'events', defs: 'ints', known: 'event' },
};

/** The life kept of `person`. */
export const lifeRow = (world: WorldState, person: number): EntityRow | undefined =>
  tableOf(world, 'life').find((r) => r['person'] === person);

const HERE = new Set(['alive', 'away', 'outlaw']);

/** Whether `p` is still of the valley: at home, on the road or in its woods. */
export const ofValley = (p: EntityRow | undefined): p is EntityRow =>
  HERE.has(p?.['status'] as string);
