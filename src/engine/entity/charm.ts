// Enchanted things (P7 Slice 6, V-343 q2), read as data from engine cunning's `charm` table so the
// systems an enchantment bends (tool wear and speed, warmth, walking, watering, the wolves) need
// not import it: the charm on an item, and the school of the enchanted tool a person holds.
import type { EntityRow, WorldState } from '../core/index.ts';
import { entityOf } from './tables.ts';

const charms = (world: WorldState): EntityRow[] => world.entities['charm'] ?? [];

/** The charm on item `id`, if it was enchanted. */
export const charmOn = (world: WorldState, id: number): EntityRow | undefined =>
  charms(world).find((c) => c['item'] === id);

/** The school of the enchanted tool `person` holds ('' for none): the first made, if several. */
export function charmHeld(world: WorldState, person: number): string {
  for (const c of charms(world)) {
    const item = entityOf(world, 'item', c['item'] as number);
    if (item && item['owner'] === person && item['state'] === 'held') return c['school'] as string;
  }
  return '';
}
