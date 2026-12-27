// The marks on the land on the map (6E Slice 8, V-329): the gibbet (a dark shroud while someone
// hangs there), the stocks, cairns, carved stones, an outlaws' camp and a hermit's cell, each one
// tile drawn in the world for everyone; a mark that falls leaves the map. The camp is drawn while
// it is lived in, and its secret ring stays the dark marks' (darkmarks.ts), for the player alone.
// A tap on a mark's tile opens its page: what it is, whose, since when, how long it stands and
// what it does to those who pass, with its line (words: tales.json `marks.page`). A pure read.
import { content } from '../content/index.ts';
import {
  onGround,
  personName,
  recordOf,
  tableOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
  hallOf,
  hangingIn,
} from '../engine/index.ts';
import type { LandMark } from './protocol-build.ts';
import type { LedgerLine, TileView } from './protocol.ts';
import { pageStory } from './talepage.ts';
import { dayOf, fillWords, tickOf } from './when.ts';

/** A mark with the row behind it, its page's words and its line. */
interface Found extends LandMark {
  row: EntityRow;
  vars: Record<string, string | number>;
  why: number;
  /** The story a stone tells (P8 Slice 11). */
  story?: number;
}

const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const at = (r: EntityRow) => ({ x: r['x'] as number, y: r['y'] as number });
const when = (world: WorldState, line: number, tick?: number): string => {
  const t = tick ?? tickOf(world, line);
  return t === undefined ? 'an older day' : dayOf(t);
};

function gibbets(world: WorldState): Found[] {
  return tableOf(world, 'gibbet')
    .filter((r) => !r['fell'])
    .map((r) => {
      const name = personName(world, r['person'] as number, 'someone');
      const hung = !r['down'];
      const since = hung ? dayOf(r['hung'] as number) : when(world, r['down'] as number);
      const frame = hung ? 'mark.gibbet.hung' : 'mark.gibbet';
      return { frame, ...at(r), row: r, vars: { name, since }, why: r['line'] as number };
    });
}

function stocks(world: WorldState): Found[] {
  return tableOf(world, 'stocks')
    .filter((r) => !r['fell'])
    .map((r) => {
      const first = recordOf(world, r['line'] as number);
      const who = first && 'actors' in first ? (first.actors[0] ?? 0) : 0;
      const name = personName(world, who, 'someone');
      const vars = {
        name,
        since: when(world, r['line'] as number),
        used: dayOf(r['used'] as number),
      };
      return { frame: 'mark.stocks', ...at(r), row: r, vars, why: r['last'] as number };
    });
}

function cairns(world: WorldState): Found[] {
  return onGround(world)
    .filter((g) => g['rite'] === 'cairn' && g['state'] === 'filled')
    .map((g) => {
      const name = personName(world, g['person'] as number, 'someone');
      const vars = { name, since: when(world, g['buried'] as number) };
      return { frame: 'mark.cairn', ...at(g), row: g, vars, why: g['buried'] as number };
    });
}

function stones(world: WorldState): Found[] {
  return tableOf(world, 'stone').map((r) => {
    const carved = recordOf(world, r['line'] as number);
    const tale = carved && 'data' in carved ? String(carved.data['tale'] ?? '') : '';
    const vars = { year: r['year'] as number, tale: tale || 'its words are worn' };
    const story = r['story'] as number;
    return { frame: 'mark.carved', ...at(r), row: r, vars, why: r['line'] as number, story };
  });
}

function places(world: WorldState): Found[] {
  const camp = tableOf(world, 'camp')
    .filter((c) => !c['ended'])
    .map((c) => ({ frame: 'mark.camp', ...at(c), row: c, vars: {}, why: c['line'] as number }));
  const cells = tableOf(world, 'cell')
    .filter((c) => c['built'])
    .map((c) => {
      const name = personName(world, c['person'] as number, 'someone');
      const vars = { name, since: when(world, c['built'] as number) };
      const frame = c['ended'] ? 'cellLeft' : 'cell';
      return { frame: 'mark.cell', page: frame, ...at(c), row: c, vars, why: c['built'] as number };
    });
  return [...camp, ...cells];
}

const found = (world: WorldState): (Found & { page?: string })[] => [
  ...gibbets(world),
  ...stocks(world),
  ...cairns(world),
  ...stones(world),
  ...places(world),
];

/** The carved boards, on the middle of the hall's north wall clear of its door (P8 Slice 11). A tap
 * there opens the hall's page, so they have none of their own. */
function wallBoards(world: WorldState): LandMark[] {
  const hall = hallOf(world);
  if (!hall || !hangingIn(world, hall.id).length) return [];
  const { x, y } = at(hall);
  const mid = x + Math.floor((hall['w'] as number) / 2);
  const isDoor = hall['door'] === y * world.map.width + mid;
  return [{ frame: 'mark.board', x: isDoor ? mid - 1 : mid, y }];
}

/** Every mark on the land, for the map. */
export const landMarks = (world: WorldState): LandMark[] => [
  ...found(world).map(({ frame, x, y }) => ({ frame, x, y })),
  ...wallBoards(world),
];

/** The mark on surface tile (x, y), for its page: title, words, what it does, its line. The camp's
 * page is the dark marks' (darkmarks.ts). */
export function tileLandMark(
  world: WorldState,
  x: number,
  y: number,
  lineOf: (e: SimEvent | Stub) => LedgerLine,
): Pick<TileView, 'landMark'> {
  const m = found(world).find((f) => f.x === x && f.y === y && f.frame !== 'mark.camp');
  const words = m && content.tales.marks.page[m.page ?? m.frame.replace(/^mark\./, '')];
  if (!m || !words) return {};
  const [title = '', text = '', does = ''] = words;
  const e = recordOf(world, m.why);
  const tale = m.story && pageStory(world, m.story)?.id;
  return {
    landMark: {
      title: cap(fillWords(title, m.vars)),
      text: cap(fillWords(text, m.vars)),
      ...(does && { does }),
      ...(e && { line: lineOf(e) }),
      ...(tale && { tale }),
    },
  };
}
