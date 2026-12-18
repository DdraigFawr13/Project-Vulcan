// A warded door on its house's page (P7 Slice 6, V-343 q3; Slice 9, V-364 q5): what it wards
// against, who carved it and when, who asked and what they paid, with why? to its carving; then
// what it does as built. Pure reads of engine cunning's `ward` table and its content numbers;
// nothing here decides a rule.
import { content } from '../content/index.ts';
import { personName, recordOf, type EntityRow, type WorldState } from '../engine/index.ts';
import { onDay } from './views.ts';

/** What a ward against each misfortune does as built (health sick, herding fight, cunning's
 * curses), and what every ward does (gift healing and warming, the Fair Folk). */
function doesWords(against: string): string {
  const w = content.cunning.ward;
  const sick = w.sick === 2 ? 'half as often' : `${w.sick} times less often`;
  const own: Record<string, string> = {
    sickness: `a catching sickness takes those here ${sick}`,
    beasts: `beasts keep off its ground, ${w.ground} tiles about the door`,
    witchcraft: 'no bought curse lands on those here',
  };
  const all =
    'no healing or warming spell from outside the household crosses this door; the Fair Folk’s gifts and bargains stop';
  return `${own[against] ? `${own[against]}; ` : ''}${all}.`;
}

/** The rows of the standing wards over `main`'s door, for its house page. */
export function wardRows(
  world: WorldState,
  main: EntityRow,
): { name: string; text: string; why?: number }[] {
  return (world.entities['ward'] ?? [])
    .filter((w) => w['house'] === main.id && w['state'] === 'carved' && !w['ended'])
    .flatMap((w) => {
      const line = recordOf(world, w['line'] as number);
      const when = line ? `, ${onDay(line.tick)}` : '';
      const carver = personName(world, w['carver'] as number, 'a Gifted');
      const asker = personName(world, w['asker'] as number, 'the household');
      const paid = w['paid']
        ? `; paid ${/^[aeiou]/.test(w['paid'] as string) ? 'an' : 'a'} ${w['paid'] as string}`
        : '';
      const against = w['against'] as string;
      return [
        {
          name: 'Ward',
          text: `Against ${against}, carved over the door by ${carver}${when}; asked by ${asker}${paid}.`,
          why: w['line'] as number,
        },
        { name: 'It does', text: doesWords(against) },
      ];
    });
}
