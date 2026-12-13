// Turning points in the recaps (6U Slice 8, V-290 q4): a turning point heads its season's recap
// (its title from colony.json `turning.kinds[].title`), "What turned" first with its line and its
// cause for why?, then "It left" (the kind's `left`); the year's recap lists the year's turning
// points first. Words from content and the turning line's own slots; a pure read.
import { content } from '../content/index.ts';
import {
  clockAt,
  recordOf,
  tableOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { RecapView } from './protocol-time.ts';
import { filled } from './when.ts';

type Section = RecapView['sections'][number];

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The turning points the recap `a` covers: its season's, or its year's for a year recap. */
function turnsOf(world: WorldState, a: EntityRow): EntityRow[] {
  return tableOf(world, 'turning').filter((t) => {
    const c = clockAt(t['at'] as number, content.calendar);
    return c.year === a['year'] && (a['kind'] === 'year' || c.season === a['season']);
  });
}

/** One turning point's sentences: what turned (its cause and its line for why?), what it left,
 * and its title. */
function turnOf(world: WorldState, t: EntityRow, line: (e: SimEvent | Stub) => LedgerLine) {
  const e = recordOf(world, t['line'] as number);
  if (!e) return undefined;
  const def = content.colony.turning.kinds.find((k) => k.id === t['kind']);
  const season = content.calendar.seasons[clockAt(e.tick, content.calendar).season] ?? '';
  const data = { season, ...('data' in e ? e.data : {}) };
  const cause = recordOf(world, t['cause'] as number);
  return {
    turned: { text: line(e).text, lines: [...(cause ? [line(cause)] : []), line(e)] },
    left: def && filled(def.left, data),
    title: def && filled(def.title, data),
  };
}

/** Turning points at the head of recap `a`: its title (season recaps only) and the sections to
 * put first; none when nothing turned. */
export function turnedIn(
  world: WorldState,
  a: EntityRow,
  line: (e: SimEvent | Stub) => LedgerLine,
): { title?: string; sections: Section[] } {
  const turns = turnsOf(world, a).flatMap((t) => turnOf(world, t, line) ?? []);
  if (!turns.length) return { sections: [] };
  const heads = content.annals.page.heads;
  const turned: Section = { id: 'turn', sentences: turns.map((t) => t.turned) };
  const left: Section = {
    id: 'left',
    sentences: turns.flatMap((t) => (t.left ? [{ text: t.left, lines: [] }] : [])),
  };
  if (heads['turn'] !== undefined) turned.head = heads['turn'];
  if (heads['left'] !== undefined) left.head = heads['left'];
  const year = a['kind'] === 'year';
  const title = turns.find((t) => t.title)?.title;
  return {
    ...(title && !year && { title: cap(title) }),
    sections: [turned, ...(year || !left.sentences.length ? [] : [left])],
  };
}
