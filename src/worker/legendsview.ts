// The boards on the hall wall and the Ledger's Legends tab (P8 Slice 11, V-446; docs/LEGENDS.md):
// every tale in a song, on a stone, on the wall or in a byname, most told first, one whose board was
// covered or burned with how it was lost; then everyone who died here, with the line of their death,
// and the way to their life while the valley keeps it (V-421). Pure reads.
import { content } from '../content/index.ts';
import {
  boardsOf,
  hangingIn,
  people,
  personName,
  recordOf,
  storiesOf,
  tableOf,
  wallRoom,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { cap } from './dangerview.ts';
import type { LegendsView, WallView } from './protocol-legends.ts';
import type { LedgerLine } from './protocol.ts';
import { artOf, asTold, marksOf, pageStory, seasonWhen, titleOf, versionOf } from './talepage.ts';

/** The boards on the wall of the hall, newest first, who cut them and how many more it has room for. */
export function wallView(world: WorldState, hall: EntityRow): WallView {
  const up = hangingIn(world, hall.id).reverse();
  const boards = up.flatMap((b) => {
    const story = pageStory(world, b['story'] as number);
    if (!story) return [];
    const art = artOf(story, b['level'] as number)!;
    return [{ story: story.id, title: titleOf(world, story), text: b['text'] as string, art }];
  });
  const making = boardsOf(world).find((b) => !b['line']);
  const { evenings } = content.tales.marks.wall;
  const now = making
    ? ` ${personName(world, making['by'] as number, 'Someone')} is cutting ${boards.length ? 'another' : 'one'}: ${making['evenings'] as number} of ${evenings} evenings done.`
    : '';
  if (!boards.length)
    return {
      boards,
      note: `${boardsOf(world).some((b) => b['lost']) ? 'No board hangs on its wall now' : 'No tale is cut on its wall yet'}. The biggest are, one a season.${now}`,
    };
  const hands = [...new Set(up.map((b) => b['by'] as number))];
  const names = hands.map((id) => personName(world, id, 'someone'));
  const by =
    hands.length === 1
      ? `${names[0]}, ${asTold(world, hands[0]!, up.length > 1)}`
      : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}, each as they told it`;
  const room = wallRoom(hall) - up.length;
  const more = room > 0 ? ` Room for ${room} more.` : ' The wall is full.';
  return { boards, note: `Cut by ${by}.${more}${now}` };
}

/** One tale of the list. */
function taleCard(world: WorldState, story: EntityRow): LegendsView['tales'][number] | undefined {
  const { songs, stones, bynames, boards } = marksOf(world, story);
  const hangs = boards.some((b) => !b['lost']);
  const gone = hangs ? undefined : boards.at(-1);
  const marks = [
    ...(songs.length ? ['song'] : []),
    ...(stones.length ? ['stone'] : []),
    ...(bynames.length ? ['byname'] : []),
    ...(hangs ? ['hall wall'] : []),
    ...(gone ? ['lost board'] : []),
  ];
  if (!marks.length) return undefined;
  const when = seasonWhen(world, story['event'] as number);
  const how = gone?.['lost'] === 'burned' ? 'burned with the hall' : 'was covered by a newer one';
  return {
    ...{ story: story.id, top: `${cap(marks.join(', '))} · ${when}`, title: titleOf(world, story) },
    text: `“${versionOf(world, story).text}”`,
    ...(gone && {
      lost: `Its board ${how}: ${seasonWhen(world, gone['lostLine'] as number).toLowerCase()}.`,
    }),
  };
}

/** Whether `p` came with the band that settled the valley. */
const founded = (world: WorldState, p: EntityRow): boolean =>
  !p['bornLine'] && recordOf(world, p['arrived'] as number)?.type === 'people.arrived';

/** Everyone who died here, the last first. */
function deadOfValley(
  world: WorldState,
  line: (e: SimEvent | Stub) => LedgerLine,
): LegendsView['dead'] {
  const lives = new Set(tableOf(world, 'life').map((r) => r['person']));
  const died = new Map(tableOf(world, 'body').map((b) => [b['person'], b['died'] as number]));
  return people(world)
    .filter((p) => p['status'] === 'dead' || p['status'] === 'buried')
    .sort((a, b) => (died.get(b.id) ?? 0) - (died.get(a.id) ?? 0))
    .flatMap((p) => {
      const why = died.get(p.id);
      const e = why ? recordOf(world, why) : undefined;
      if (!why || !e) return [];
      const said = line(e);
      const when = `died in ${seasonWhen(world, why).toLowerCase()}`;
      return [
        {
          ...{ person: p.id, name: p['name'] as string, text: said.text },
          why: said.why ? why : 0,
          top: founded(world, p) ? `Founder · ${when}` : cap(when),
          ...(lives.has(p.id) && { life: `Read ${p['sex'] === 'm' ? 'his' : 'her'} life` }),
        },
      ];
    });
}

export const legendsView = (
  world: WorldState,
  line: (e: SimEvent | Stub) => LedgerLine,
): LegendsView => ({
  tales: storiesOf(world)
    .filter((s) => !s['young'])
    .sort((a, b) => (b['told'] as number) - (a['told'] as number) || a.id - b.id)
    .flatMap((s) => taleCard(world, s) ?? []),
  dead: deadOfValley(world, line),
});
