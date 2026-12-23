// The dress on the map, seen from any side: the band's own shapes, plainer, as a person is 40 px tall.
import type { Placing } from './cover.ts';
import type { Look } from './look.ts';
import type { Laid } from './picture.ts';

type Shape = readonly [path: string, dye: string, flat?: true];

const DWARF: readonly Shape[] = [
  ['M14 38C9 48 8 62 9 74L51 74C52 62 51 48 46 38Z', 'cloth'],
  ['M9 67L51 67 51 74 9 74Z', 'trim', true],
  ['M9 58h42v5h-42Z', 'belt', true],
];
const WOMAN: readonly Shape[] = [
  ['M20 36C15 50 11 66 10 80L50 80C49 66 45 50 40 36Z', 'cloth'],
  ['M10.5 72L49.5 72 50 80 10 80Z', 'trim', true],
  ['M15 54h30v5h-30Z', 'belt', true],
];
const MAN: readonly Shape[] = [
  ['M18 36C14 48 14 62 15 74L45 74C46 62 46 48 42 36Z', 'cloth'],
  ['M15 67L45 67 45 74 15 74Z', 'trim', true],
  ['M15 54h30v5h-30Z', 'belt', true],
];
const SIDE_DWARF: readonly Shape[] = [
  ['M19 36C16 50 14 62 13 74L46 74C45 62 44 48 41 36Z', 'cloth'],
  ['M13.5 67L45.5 67 46 74 13 74Z', 'trim', true],
  ['M14 58h32v5h-32Z', 'belt', true],
];
const SIDE_WOMAN: readonly Shape[] = [
  ['M22 36C19 50 15 62 14 80L45 80C44 62 40 48 37 36Z', 'cloth'],
  ['M14.5 73L44.5 73 45 80 14 80Z', 'trim', true],
  ['M19 54h22v5h-22Z', 'belt', true],
];
const SIDE_MAN: readonly Shape[] = [
  ['M22 36C19 50 20 62 19 74L42 74C41 62 40.5 48 37.5 36Z', 'cloth'],
  ['M19.5 67L41.5 67 42 74 19 74Z', 'trim', true],
  ['M19 54h22v5h-22Z', 'belt', true],
];
const APRON = 'M23 58L37 58 40 76 20 76Z';
const SIDE_APRON = 'M36 58L41 58 45 76 37 76Z';
/** A giant's fur over the shoulders. */
const FUR = 'M12 46C14 36 22 34 30 37C38 34 46 36 48 46C42 50 36 44 30 46C24 44 18 50 12 46Z';

/** The lowest edge of the dress in the box. */
export const hemOf = (l: Look): number => (l.race !== 'dwarf' && l.female ? 80 : 74);

export function dressParts(l: Look, facing: 's' | 'n' | 'e', at: Placing): Laid[] {
  const side = facing === 'e';
  const dwarf = l.race === 'dwarf';
  const shapes = dwarf
    ? side
      ? SIDE_DWARF
      : DWARF
    : l.female
      ? side
        ? SIDE_WOMAN
        : WOMAN
      : side
        ? SIDE_MAN
        : MAN;
  const parts: Laid[] = shapes.map(([path, dye, flat]) => ({ path, dye, at, flat }));
  // Every other woman wears an apron, as in the band.
  if (l.female && l.id % 2 === 1 && !dwarf && facing !== 'n')
    parts.push({ path: side ? SIDE_APRON : APRON, dye: 'apron', at, flat: true });
  if (l.race === 'giant' && !side) parts.push({ path: FUR, dye: 'fur', at });
  return parts;
}
