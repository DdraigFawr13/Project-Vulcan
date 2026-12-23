// Taken by the Fair Folk (P7 Slice 9, V-364 q4): one taken keeps a greyed face in the strip,
// marked "taken", until home or mourned; their page gives the day taken, the day the year and a
// day runs out, and the grown kin living to keep watch. Pure reads of engine rite's `taken` table;
// whether they come home is the engine's (rite taken.ts), worded here from content numbers.
import { content } from '../content/index.ts';
import {
  alive,
  grown,
  kinOf,
  list,
  pronouns,
  tableOf,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { TakenView } from './protocol-people.ts';
import { onDay } from './views.ts';

/** The open `taken` row of `p`, while they are away. */
export const takenRow = (world: WorldState, p: EntityRow): EntityRow | undefined =>
  p['status'] === 'gone'
    ? tableOf(world, 'taken').find((t) => t['person'] === p.id && !t['done'])
    : undefined;

/** "Ketvald, her husband": a kin word for `q` as `p`'s kin. */
function kinWord(p: EntityRow, q: EntityRow): string {
  const their = pronouns(p).their;
  const word =
    p['partner'] === q.id
      ? q['sex'] === 'f'
        ? 'wife'
        : 'husband'
      : p['mother'] === q.id
        ? 'mother'
        : p['father'] === q.id
          ? 'father'
          : q['sex'] === 'f'
            ? 'daughter'
            : 'son';
  return `${q['name'] as string}, ${their} ${word}`;
}

/** The page of one taken, while away; none for anyone else. */
export function takenView(world: WorldState, p: EntityRow): TakenView | undefined {
  const t = takenRow(world, p);
  if (!t) return undefined;
  const f = content.callings.dark.fey;
  const pro = pronouns(p);
  const kin = alive(world).filter((q) => grown(world, content, q) && kinOf(world, q, p.id));
  const rule = `With grown kin living ${pro.they} ${pro.they === 'they' ? 'come' : 'comes'} home; with none, ${f.never} in 100 never do.`;
  const of = content.calendar.monthNames.length;
  const [from, back] = [t['at'] as number, t['back'] as number];
  const gone = Math.floor(((world.tick - from) * of) / (back - from));
  return {
    months: [Math.min(of, gone), of],
    rows: [
      {
        name: 'Status',
        text: `Taken by the Fair Folk at the ${t['place'] as string}, ${onDay(t['at'] as number)}: a year and a day, till ${onDay(t['back'] as number)}`,
        why: t['line'] as number,
      },
      {
        name: 'Kin to keep watch',
        text: `${kin.length ? list(kin.map((q) => kinWord(p, q))) : 'None living'}. ${rule}`,
      },
    ],
  };
}
