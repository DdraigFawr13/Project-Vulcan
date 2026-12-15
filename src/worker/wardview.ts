// A warded door on its house's page (P7 Slice 6, V-343 q3): who carved it, what it wards against,
// who asked and what they paid, and that no spell crosses it. Pure reads of engine cunning's
// `ward` table; nothing here decides a rule.
import { personName, recordOf, type EntityRow, type WorldState } from '../engine/index.ts';
import { clockView } from './views.ts';

/** The rows of the standing wards over `main`'s door, for its house page. */
export function wardRows(
  world: WorldState,
  main: EntityRow,
): { name: string; text: string; why?: number }[] {
  return (world.entities['ward'] ?? [])
    .filter((w) => w['house'] === main.id && w['state'] === 'carved' && !w['ended'])
    .map((w) => {
      const line = recordOf(world, w['line'] as number);
      const c = line && clockView(line.tick);
      const when = c ? `, Day ${c.day} of ${c.monthName}` : '';
      const carver = personName(world, w['carver'] as number, 'a Gifted');
      const asker = personName(world, w['asker'] as number, 'the household');
      const paid = w['paid']
        ? `, paid ${/^[aeiou]/.test(w['paid'] as string) ? 'an' : 'a'} ${w['paid'] as string}`
        : '';
      return {
        name: 'Ward',
        text: `against ${w['against'] as string}, carved over the door by ${carver}${when}; asked by ${asker}${paid}. No spell crosses this door.`,
        why: w['line'] as number,
      };
    });
}
