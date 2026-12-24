// Enchanted things and wards (P7 Slice 6, V-343 q2, q3), read as data from engine cunning's
// `charm` and `ward` tables so the systems they bend (tool wear and speed, warmth, walking,
// watering, sickness, the wolves, the gift's spells) need not import it: the charm on an item, the
// school of the enchanted tool a person holds, and the standing ward over a house's door.
import type { EntityRow, WorldState } from '../core/index.ts';
import { ownItems } from './owned.ts';

const charms = (world: WorldState): EntityRow[] => world.entities['charm'] ?? [];

/** The charm on item `id`, if it was enchanted. */
export const charmOn = (world: WorldState, id: number): EntityRow | undefined =>
  charms(world).find((c) => c['item'] === id);

/** The school of the enchanted tool `person` holds ('' for none): the first made, if several. */
export function charmHeld(world: WorldState, person: number): string {
  const all = charms(world);
  if (!all.length) return '';
  const held = ownItems(world, person).filter((i) => i['state'] === 'held');
  if (!held.length) return '';
  const charm = all.find((c) => held.some((i) => i.id === c['item']));
  return (charm?.['school'] as string) ?? '';
}

/** The standing ward over house `house`'s door (its main row's id), against `against` if given. */
export const wardOn = (world: WorldState, house: number, against?: string): EntityRow | undefined =>
  (world.entities['ward'] ?? []).find(
    (w) =>
      w['house'] === house &&
      w['state'] === 'carved' &&
      !w['ended'] &&
      (against === undefined || w['against'] === against),
  );
