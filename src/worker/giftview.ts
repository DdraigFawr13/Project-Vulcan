// A taught Gifted's line on the person sheet (P7 Slice 2 part 2, V-330): the school and the
// spells they know, with why? to the line of the last one learnt (which names the teacher or the
// book). Nothing for anyone untaught; nobody casts until Slice 3. A pure read, not a lever.
import { content } from '../content/index.ts';
import { giftOf, type EntityRow, type WorldState } from '../engine/index.ts';
import type { WalkerView } from './protocol-people.ts';

export function giftView(world: WorldState, p: EntityRow): Pick<WalkerView, 'taught'> {
  const g = giftOf(world, p.id);
  const spells = String(g?.['spells'] ?? '')
    .split('|')
    .filter((x) => x);
  if (!g?.['taught'] || !spells.length) return {};
  const school = content.schools.find((s) => s.id === g['school'])?.name ?? String(g['school']);
  const names = spells.map((id) =>
    (content.abilities.find((a) => a.id === id)?.name ?? id).toLowerCase(),
  );
  return {
    taught: {
      text: `Taught ${school.toLowerCase()} magic: ${names.join(', ')}.`,
      why: g['last'] as number,
    },
  };
}
