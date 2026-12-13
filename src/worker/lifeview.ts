// A life on the Memories tab (6U Slice 8, V-290 q2 and q3): every ambition a person has held,
// newest first, each Now (how close), Met, Given up, Lost (to whom) or Died wanting, with the turn
// of life it was taken at and why?; and their spare time last season, a row a pastime: the hours,
// and what it left. Grown-ups only. Words from content (self.json, pastimes.json) and the engine's
// rows; a pure read.
import { content } from '../content/index.ts';
import {
  ambitionsOf,
  ambitionText,
  grown,
  openAmbition,
  personName,
  pronouns,
  recordOf,
  spareOf,
  TICKS_PER_DAY,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { AmbitionRowView, SpareRowView } from './protocol-people.ts';
import { clockView } from './views.ts';
import { dayOf } from './when.ts';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** "Seedmonth, Year 2". */
function monthOf(tick: number): string {
  const c = clockView(tick);
  return `${c.monthName}, Year ${c.year}`;
}

/** How it was taken: at a turn of life, by chance later, or on arrival. */
function takenWords(world: WorldState, a: EntityRow, p: EntityRow): string {
  const taken = content.self.taken;
  const turn = a['turn'] as string;
  const came = recordOf(world, p['arrived'] as number)?.tick;
  const since = a['since'] as number;
  if (turn === 'grown' && came !== undefined && since - came < TICKS_PER_DAY) return taken.arrival;
  return taken[turn as keyof typeof taken] ?? taken.later;
}

/** A skill's name in a sentence ("smithing"). */
const skillWord = (id: string): string =>
  (content.abilities.find((s) => s.id === id)?.name ?? id).toLowerCase();

/** "smithing at 3 of 8": how close an open one stands, '' where the kind has no measure. */
function nearWords(a: EntityRow): string {
  const def = content.self.ambitions.find((d) => d.id === a['ambition']);
  if (!def?.near) return '';
  return `${cap(
    def.near
      .replace('{skill}', skillWord(a['skill'] as string))
      .replace('{best}', String(a['best']))
      .replace('{to}', String(def.to ?? ''))
      .replace('{larder}', String(content.self.ambition.larder))
      .replace('{tale}', String(content.self.ambition.tale)),
  )}.`;
}

/** What waits for an open one: patient ones as long as it takes; others give up in two years. */
function clockWords(world: WorldState, a: EntityRow): string {
  const def = content.self.ambitions.find((d) => d.id === a['ambition']);
  if (def?.patient) return 'They will wait for it as long as it takes.';
  const days = Math.floor((world.tick - (a['moved'] as number)) / TICKS_PER_DAY);
  const left = Math.max(1, content.self.ambition.giveUpDays - days);
  return `${left} ${left === 1 ? 'day' : 'days'} more with no step closer and they give it up.`;
}

const BAND = {
  ...{ '': 'Met', 'gave-up': 'Given up', gone: 'Given up' },
  ...{ lost: 'Lost', died: 'Died', left: 'Left' },
};

/** One ambition as its row. */
function ambitionRow(world: WorldState, a: EntityRow, p: EntityRow): AmbitionRowView {
  const what = ambitionText(content, a, pronouns(p).their, world);
  const taken = `${takenWords(world, a, p)}, ${monthOf(a['since'] as number)}`;
  if (openAmbition(a)) {
    const near = nearWords(a);
    return {
      band: 'Now',
      text: `Wants ${what}.`,
      note: `${taken}. ${near ? `${near} ` : ''}${clockWords(world, a)}`,
      why: a['line'] as number,
    };
  }
  const failed = (a['failed'] as string) || '';
  const end = (a['end'] as number) || 0;
  const when = dayOf(a['ended'] as number);
  const how =
    failed === 'lost'
      ? `lost to ${personName(world, a['about'])}, ${when}`
      : failed === 'died'
        ? `still wanting it at the end`
        : failed === 'left'
          ? `still wanting it when they left the valley, ${when}`
          : `${failed ? 'given up' : 'met'}, ${when}`;
  return {
    band: BAND[failed as keyof typeof BAND] ?? 'Ended',
    text: `${failed ? 'Wanted' : 'Set out'} ${what}${failed ? '' : ', and did'}.`,
    note: `${taken}; ${how}.`,
    why: end || (a['line'] as number),
  };
}

/** Every ambition `p` held, newest first. */
export function ambitionRows(world: WorldState, p: EntityRow): AmbitionRowView[] {
  return ambitionsOf(world, p.id)
    .map((a) => ambitionRow(world, a, p))
    .reverse();
}

/** Last season's spare time of a grown-up, the most hours first; none for a child. */
export function spareRows(world: WorldState, p: EntityRow): SpareRowView[] | undefined {
  if (!grown(world, content, p)) return undefined;
  return spareOf(world, content, p.id).flatMap((s) => {
    const def = content.pastimes.kinds.find((k) => k.id === s.kind);
    if (!def) return [];
    const counted = def.left.includes('{n}');
    const words = s.gave && def.gave ? def.gave : def.left;
    const left =
      counted && !s.got && !s.gave && def.none
        ? def.none
        : words.replace('{n}', String(s.got)).replace('{gave}', String(s.gave));
    return [{ hours: Math.max(1, Math.round(s.minutes / 60)), name: cap(def.name), left }];
  });
}
