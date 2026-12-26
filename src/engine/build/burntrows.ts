// Burnt houses (P8 Slice 6, V-383): the `burnt` rows engine blaze keeps, read as data. A house row
// burnt is roofless, or its walls are down too, until the builders and the thatcher put it back;
// nobody is given a bed in it meanwhile. No import but the entity reads (used by beds.ts).
import type { WorldState } from '../core/index.ts';

/** Whether house row `id` (a house or a room of one) is burning or burnt out now. */
export const isBurnt = (world: WorldState, id: number): boolean =>
  (world.entities['burnt'] ?? []).some((r) => r['house'] === id) ||
  (world.entities['burning'] ?? []).some(
    (r) => r['ref'] === id && (r['what'] === 'roof' || r['what'] === 'walls') && r['ended'] === '',
  );
