// A tale's page (P8 Slice 11, V-446; docs/LEGENDS.md): the words most of the living tell and how many
// tell them so, what happened (always the ledger's own line), how the tale grew, from the first telling
// of each new version to the song, the stone, the byname and the board, and where it stands now. A
// tale that names a child has no page. A pure read.
import { content } from '../content/index.ts';
import {
  boardsOf,
  clockAt,
  dangersOf,
  deadOf,
  entityOf,
  hallOf,
  list,
  personName,
  personOf,
  pronouns,
  recordOf,
  rowsBy,
  songsOf,
  stonesOf,
  storiesOf,
  tableOf,
  taleDef,
  taleText,
  taleTitle,
  toldOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { cap, nowOf, pastOf } from './dangerview.ts';
import type { BoardArt, TalePage } from './protocol-legends.ts';
import type { LedgerLine } from './protocol.ts';
import { clockView } from './views.ts';

type LineOf = (e: SimEvent | Stub) => LedgerLine;

/** The story `id`, unless it names a child: that one has no page and no way to it. */
export const pageStory = (world: WorldState, id: number): EntityRow | undefined =>
  storiesOf(world).find((s) => s.id === id && !s['young']);

export const titleOf = (world: WorldState, story: EntityRow): string =>
  taleTitle({ world, content }, story);

const truthOf = (story: EntityRow): string =>
  taleText(content, story, taleDef(content, story['tale'] as string)!.truth);

/** What stands of `story`: its song, stone, bynames and boards, each once it is made. */
export function marksOf(world: WorldState, story: EntityRow) {
  const of = (rows: readonly EntityRow[]) => rows.filter((r) => r['story'] === story.id);
  return {
    songs: of(songsOf(world)).filter((s) => s['made']),
    stones: of(stonesOf(world)),
    bynames: of(tableOf(world, 'byname')),
    boards: of(boardsOf(world)).filter((b) => b['line']),
  };
}

/** The version most of the living tell, the most bent of two told as much; once nobody tells it, the
 * one that stands. */
export function versionOf(world: WorldState, story: EntityRow) {
  const { truth } = taleDef(content, story['tale'] as string)!;
  const holders = rowsBy(world, 'tale', 'story', story.id).filter(
    (t) => personOf(world, t['person'])?.['status'] === 'alive',
  );
  const words = (t: EntityRow) => taleText(content, story, t['level'] as number);
  const by = new Map<string, EntityRow[]>();
  for (const t of holders) by.set(words(t), [...(by.get(words(t)) ?? []), t]);
  const far = (rows: readonly EntityRow[]) => Math.abs((rows[0]!['level'] as number) - truth);
  const [most] = [...by.values()].sort((a, b) => b.length - a.length || far(b) - far(a));
  const { songs, boards } = marksOf(world, story);
  const left = boards.at(-1) ?? songs.at(-1);
  const level = (most?.[0]?.['level'] ?? left?.['level'] ?? truth) as number;
  return { level, text: taleText(content, story, level), holders, most: most ?? [], words };
}

/** What stands beside a tale's words as a picture: its kind (which beast, for a beast's), and how
 * bent. Only tales big enough for the wall have one. */
export function artOf(story: EntityRow, level: number): BoardArt | undefined {
  const def = taleDef(content, story['tale'] as string);
  if (!def?.wall) return undefined;
  const { species } = JSON.parse(story['words'] as string) as { species?: string };
  return { kind: species ? `${def.id}-${species.replace(' ', '-')}` : def.id, level };
}

/** "Winter, year 1", the season line `id` fell in. */
export function seasonWhen(world: WorldState, id: number): string {
  const c = clockAt(recordOf(world, id)?.tick ?? 0, content.calendar);
  return `${cap(content.calendar.seasons[c.season] ?? '')}, year ${c.year}`;
}

/** How many of those who know it tell it so, and who still tells it as it was. */
function knowsOf(world: WorldState, story: EntityRow): string {
  const { text, holders, most, words } = versionOf(world, story);
  const truth = truthOf(story);
  const name = (t: EntityRow) => who(world, t['person']);
  const [n, all] = [most.length, holders.length];
  if (!all) return 'Nobody tells it any more.';
  const so = text === truth ? ' as it was' : ' so';
  const told =
    all === 1
      ? `Only ${name(holders[0]!)} knows it now, and tells it${so}.`
      : n === all
        ? `All ${all} who know it tell it${so}.`
        : `${n} of the ${all} who know it tell it${so}.`;
  if (text === truth) return told;
  const truly = holders.filter((t) => words(t) === truth);
  if (truly.length === 1) return `${told} Only ${name(truly[0]!)} tells it as it was.`;
  if (truly.length) return `${told} ${truly.length} tell it as it was.`;
  const own = holders.find((t) => t['person'] === story['about']);
  return all === 1
    ? told
    : `${told} Nobody tells it as it was${own ? `, not even ${name(own)}` : ''}.`;
}

/** What happened: the event's own line, and the death it ended in. */
function happened(world: WorldState, story: EntityRow, line: LineOf): TalePage['truth'] {
  const why = (id: number) => {
    const e = recordOf(world, id);
    return e ? [{ text: line(e).text, why: line(e).why ? id : 0 }] : [];
  };
  const dead = deadOf(story);
  const body =
    dead &&
    tableOf(world, 'body').find(
      (b) => b['died'] && personOf(world, b['person'])?.['name'] === dead,
    );
  const event = story['event'] as number;
  return [...why(event), ...(body && body['died'] !== event ? why(body['died'] as number) : [])];
}

/** One step of how it grew: the line behind it, and its words once `as` says which version it told. */
interface Step {
  line: number;
  says(as: (text: string, same?: string) => string): string;
}

const who = (world: WorldState, id: unknown): string => personName(world, id as number, 'someone');

/** The first telling of each version but the truth. One a song or a board brought is said there. */
function tellings(world: WorldState, story: EntityRow): Step[] {
  const heard = new Set([truthOf(story)]);
  return (story['first'] as number[])
    .map((line, level) => ({ line, text: taleText(content, story, level) }))
    .filter((f) => f.line && f.line !== story['event'])
    .sort((a, b) => a.line - b.line)
    .flatMap(({ line, text }) => {
      if (heard.has(text)) return [];
      heard.add(text);
      const e = recordOf(world, line);
      if (e?.type !== 'tale.told' || !('data' in e)) return [];
      const { teller, listener, where } = e.data;
      return [{ line, says: (as) => (as(text), `${teller} told ${listener}${where}: “${text}”`) }];
    });
}

const LOST: Readonly<Record<string, string>> = {
  covered: 'A newer board went up over it.',
  burned: 'Its board burned with the hall.',
};

/** What was made of it: songs, stones, bynames and boards, and the loss of a board. */
function makings(world: WorldState, story: EntityRow): Step[] {
  const { songs, stones, bynames, boards } = marksOf(world, story);
  const step = (line: unknown, says: Step['says']): Step => ({ line: line as number, says });
  const own = (r: EntityRow) => taleText(content, story, r['level'] as number);
  return [
    ...songs.map((s) =>
      step(s['made'], (as) => `${who(world, s['bard'])} made a song of it, ${as(own(s))}.`),
    ),
    ...stones.map((s) =>
      step(s['line'], () => 'The valley carved it on a stone by the green, as it was.'),
    ),
    ...bynames.map((b) =>
      step(b['line'], () => `Folk took to calling ${who(world, b['person'])} “${b['word']}”.`),
    ),
    ...boards.flatMap((b) => [
      step(b['line'], (as) => {
        const how = as(b['text'] as string, asTold(world, b['by'] as number, false));
        return `${who(world, b['by'])} cut it on the hall wall, ${how}.`;
      }),
      ...(b['lost'] ? [step(b['lostLine'], () => LOST[b['lost'] as string]!)] : []),
    ]),
  ];
}

/** How it grew, oldest first; a version told the same way as the one before it is not quoted again. */
function grewOf(world: WorldState, story: EntityRow): TalePage['grew'] {
  const truth = truthOf(story);
  let last = truth;
  const as = (text: string, same = 'told the same way'): string => {
    const again = text === last;
    last = text;
    if (text === truth) return 'as it was';
    if (again) return same;
    return `as “${text.replace(/\.$/, '')}”`;
  };
  return [...tellings(world, story), ...makings(world, story)]
    .sort((a, b) => a.line - b.line)
    .map(({ line, says }) => {
      const c = clockView(recordOf(world, line)?.tick ?? 0);
      return { day: `${c.day} ${c.monthName}, year ${c.year}`, text: says(as), why: line };
    });
}

/** Where it stands today, the places that tell it alike together. */
function standsOf(world: WorldState, story: EntityRow): string {
  const { songs, stones, bynames, boards } = marksOf(world, story);
  const { text: now, holders } = versionOf(world, story);
  const most = holders.length > 0;
  const truth = truthOf(story);
  const places: [place: string, text: string][] = [
    ...boards
      .filter((b) => !b['lost'])
      .map((b): [string, string] => [
        b['home'] === hallOf(world)?.id ? 'on the hall wall' : 'on the wall of the old hall',
        b['text'] as string,
      ]),
    ...songs.map((s): [string, string] => [
      `in ${who(world, s['bard'])}'s song`,
      taleText(content, story, s['level'] as number),
    ]),
    ...stones.map((): [string, string] => ['on a stone by the green', truth]),
  ];
  const how = [
    ['as it was', (t: string) => t === truth],
    ['as most tell it', (t: string) => most && t !== truth && t === now],
    ['another way again', (t: string) => most && t !== truth && t !== now],
    ['not as it was', (t: string) => !most && t !== truth],
  ] as const;
  const said = how.flatMap(([as, fits]) => {
    const here = places.filter(([, text]) => fits(text)).map(([place]) => place);
    return here.length ? [`${cap(list(here))}, ${as}.`] : [];
  });
  const names = bynames.map((b) => `In ${who(world, b['person'])}'s byname, “${b['word']}”.`);
  return [...said, ...names].join(' ') || 'Only in what people tell.';
}

/** The danger its event was told of in, by the words of the danger's own page. */
function dangerOf(world: WorldState, story: EntityRow): TalePage['danger'] {
  const d = dangersOf(world).findLast((r) =>
    toldOf(world, r).some((t) => t['line'] === story['event']),
  );
  if (!d) return undefined;
  return { id: d.id, words: cap(d['over'] ? pastOf(d) : nowOf(world, d).what) };
}

/** The page of story `id`; none for one that names a child, or is forgotten and stands nowhere. */
export function talePage(world: WorldState, id: number, line: LineOf): TalePage | undefined {
  const story = pageStory(world, id);
  if (!story) return undefined;
  const { level, text } = versionOf(world, story);
  // One that ended in a death has one version, the truth.
  const { truth } = taleDef(content, story['tale'] as string)!;
  const art = artOf(story, deadOf(story) ? truth : level);
  const danger = dangerOf(world, story);
  return {
    ...{ id, title: titleOf(world, story), when: seasonWhen(world, story['event'] as number) },
    ...(art && { art }),
    ...{ told: `“${text}”`, knows: knowsOf(world, story), truth: happened(world, story, line) },
    ...{ grew: grewOf(world, story), stands: standsOf(world, story) },
    ...(danger && { danger }),
  };
}

/** "as he told it", for a board. */
export const asTold = (world: WorldState, by: number, many: boolean): string => {
  const p = entityOf(world, 'person', by);
  return `as ${p ? pronouns(p)['they'] : 'they'} told ${many ? 'them' : 'it'}`;
};
