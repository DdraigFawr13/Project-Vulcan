// A person's dark path on their sheet (6E Slice 5, V-263): the path they walk now, where they
// are on it, what feeds it, how far word of it has spread and what could end it; and the paths
// they walked before. Words from content (callings.json) and the path's own lines; the rules
// live in engine dark (`wordOf` decides how near the valley is to knowing). A pure read; nothing
// here is a lever (V-041). A child never walks a path, so a child's sheet shows none of it.
import { content } from '../content/index.ts';
import {
  darkDefs,
  findEvent,
  list,
  pathsOf,
  personName,
  tableOf,
  TICKS_PER_DAY,
  wordOf,
  type CallingDef,
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../engine/index.ts';
import { cap } from './flock.ts';
import type { DarkView, WalkerView } from './protocol-people.ts';
import { namedWords, viewWords } from './giftview.ts';

/** The callings.json dark entry a path row walks. */
export const pathDef = (row: EntityRow): CallingDef =>
  darkDefs(content).find((c) => c.id === row['path'])!;

type Now = NonNullable<DarkView['now']>;
type Row = Now['rows'][number];

/** A line still held whole (recent, or kept for what cites it), else undefined. */
const held = (world: WorldState, id: number): SimEvent | undefined => {
  const e = findEvent(world.log, id) ?? findEvent(world.stubs, id);
  return e && 'causes' in e ? (e as SimEvent) : undefined;
};

/** The words behind the line that put them on this stage: its feed and tests (a step back's
 * reason is a bare clause, so it stays on its line behind why?). */
function stageWords(world: WorldState, row: EntityRow): string {
  const e = held(world, row['line'] as number);
  const w =
    e?.type === 'dark.stage' ? e.data['words'] : e?.type === 'dark.opened' ? e.data['why'] : '';
  return typeof w === 'string' && w ? ` ${cap(w)}.` : '';
}

const days = (n: number): string => (n === 1 ? '1 day' : `${n} days`);
const grownUps = (n: number): string => (n === 1 ? '1 grown-up' : `${n} grown-ups`);
/** 'once', 'twice', '3 times'. */
export const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** Now: the stage's sign, its days and what put them there; on the first stage, how it began. */
function nowRow(world: WorldState, row: EntityRow, def: CallingDef): Row {
  const stage = def.stages[row['stage'] as number]!;
  const on = Math.floor((world.tick - (row['since'] as number)) / TICKS_PER_DAY);
  const fed = stage.feed?.word ? ` Fed by ${stage.feed.word}.` : '';
  const began = row['stage'] === 0 ? ` ${beganWords(row)}` : '';
  const note = `${on ? `${days(on)} on this stage` : 'Reached today'}.${stageWords(world, row)}${fed}${began}`;
  return { band: 'Now', text: `${cap(stage.sign)}.`, note, why: row['line'] as number };
}

const beganWords = (row: EntityRow): string =>
  content.callings.dark.began[row['how'] as 'history' | 'luck' | 'nudge'] ?? '';

/** Began: the first stage and how it opened, then the stages passed since (never those ahead). */
function beganRow(row: EntityRow, def: CallingDef): Row {
  const passed = def.stages.slice(1, row['stage'] as number).map((s) => s.sign);
  const then = passed.length ? ` Then ${list(passed)}.` : '';
  return {
    band: 'Began',
    text: `${cap(def.stages[0]!.sign)}.`,
    note: `${beganWords(row)}${then}`,
    why: row['opened'] as number,
  };
}

/** Who saw its signs, and how often: the stories of each sign seen, and their witnesses. */
function sightings(world: WorldState, row: EntityRow, stories: Set<number>) {
  const tale = `${row['path'] as string}-seen`;
  const signs = tableOf(world, 'story').filter((s) => stories.has(s.id) && s['tale'] === tale);
  const ids = new Set(signs.map((s) => s.id));
  const saw = [
    ...new Set(
      tableOf(world, 'tale')
        // The holder is in their own sign's line, but does not count as seeing it.
        .filter(
          (t) => ids.has(t['story'] as number) && !t['teller'] && t['person'] !== row['person'],
        )
        .map((t) => t['person'] as number),
    ),
  ].sort((a, b) => a - b);
  // The strange one's sayings about them count toward knowing too (engine dark `wordOf`).
  const said = tableOf(world, 'story').filter((s) => stories.has(s.id) && s['tale'] === 'uncanny');
  const last = [...signs, ...said].map((s) => s['event'] as number).sort((a, b) => b - a)[0] ?? 0;
  const names = list(saw.map((id) => personName(world, id, 'someone')));
  const seen = signs.length
    ? `Seen ${times(signs.length)}${names ? `, by ${names}` : ''}.`
    : 'Nobody has seen a sign of it yet.';
  const told = said.length ? ` The strange one has told of it ${times(said.length)}.` : '';
  const words = `${seen}${told}`;
  return { words, last };
}

/** Secret or known: who saw its signs and how near the valley is to knowing. */
function wordRow(world: WorldState, row: EntityRow, def: CallingDef): Row {
  const w = wordOf(world, content, row);
  const seen = sightings(world, row, w.stories);
  const of = `of the other ${grownUps(w.others.length)}`;
  const believe = `${w.holds.length} ${of} ${w.holds.length === 1 ? 'believes' : 'believe'} it`;
  if (row['known'])
    return {
      band: 'Known',
      text: `The valley knows: ${def.known ?? def.name}.`,
      note: `${seen.words} ${cap(believe)}.`,
      why: row['known'] as number,
    };
  return {
    band: 'Secret',
    text: `Nobody knows yet. ${seen.words}`,
    note: `The valley knows once ${w.need} ${of} believe it; ${w.holds.length} ${w.holds.length === 1 ? 'does' : 'do'} now.`,
    why: seen.last || (row['line'] as number),
  };
}

/** A false Gifted's Folk say row (P7 Slice 9, V-364 defaults): how many fear and think well of
 * them and their namings at the moot, as a real Gifted's Known row says (giftview). */
function folkRow(world: WorldState, p: EntityRow, def: CallingDef): Row[] {
  if (def.id !== content.callings.dark.trick.path) return [];
  const said = [viewWords(world, p), namedWords(world, p.id)].filter(Boolean).join(' ');
  return [{ band: 'Folk say', text: said || 'Nobody fears or praises them yet.', why: 0 }];
}

/** A path walked before, one line: "The zealot, for 7 days: has let the curse talk go (…)." */
function pastLine(world: WorldState, row: EntityRow, p: EntityRow): DarkView['past'][number][] {
  const def = pathDef(row);
  const end = def.ends?.[row['end'] as string];
  if (!end) return [];
  const line = world.log.find(
    (e) =>
      e.type === 'dark.ended' &&
      e.actors[0] === p.id &&
      e.data['path'] === def.id &&
      e.tick === row['ended'],
  );
  const opened = held(world, row['opened'] as number)?.tick;
  const long =
    opened === undefined
      ? ''
      : `, for ${days(Math.floor(((row['ended'] as number) - opened) / TICKS_PER_DAY))}`;
  const why = line?.data['why'] ? ` (${line.data['why'] as string})` : '';
  return [{ text: `${cap(def.name)}${long}: ${end.text}${why}.`, why: line?.id ?? 0 }];
}

/** The dark path `p` walks and the ones they walked; none for one who never set foot on one. */
export function darkView(world: WorldState, p: EntityRow): Pick<WalkerView, 'dark'> {
  const mine = pathsOf(world).filter((r) => r['person'] === p.id);
  if (!mine.length) return {};
  const past = mine.filter((r) => r['ended']).flatMap((r) => pastLine(world, r, p));
  const row = mine.find((r) => !r['ended']);
  if (!row) return past.length ? { dark: { past } } : {};
  const def = pathDef(row);
  const stage = def.stages[row['stage'] as number]!;
  const known = !!row['known'];
  const endsIf = def.endsIf?.replace('{starve}', String(content.callings.dark.starve));
  return {
    dark: {
      now: {
        name: def.name,
        known,
        line: {
          text: `${cap(def.name)}: ${stage.sign}. ${known ? 'Known' : 'Secret'}.`,
          why: row['line'] as number,
        },
        rows: [
          nowRow(world, row, def),
          ...((row['stage'] as number) > 0 ? [beganRow(row, def)] : []),
          wordRow(world, row, def),
          ...folkRow(world, p, def),
          ...(endsIf ? [{ band: 'Ends if', text: endsIf, why: 0 }] : []),
        ],
      },
      past,
    },
  };
}
