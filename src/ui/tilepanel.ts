// The tile inspector's rows (panel.ts `showTile`): what lies here first, then the tile's facts,
// its ways up and down, its Send back buttons, the test levers and its lines. Shows the worker's
// `TileView`; decides nothing (GAME-02).
import type { LedgerLine, TileView } from '../worker/index.ts';
import { el, kvList } from './dom.ts';
import { keptRows, magicRows } from './keptrows.ts';
import { landFacts } from './landrows.ts';
import type { PanelActions } from './panel.ts';
import { shaftBack, shaftTitle } from './shaftrows.ts';
import { testTools } from './testtools.ts';
import { standingFacts, standingLines } from './tilerows.ts';
import { worksBack, worksDoing } from './worksrows.ts';

/** What the tile rows need from the panel. */
export interface TileDeps {
  actions: PanelActions;
  /** Test mode: the test tools and developer rows. */
  debug: boolean;
  lineRow(line: LedgerLine, prefix?: string): HTMLElement;
}

const cap = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
/** "a bed", "an anvil". */
const one = (name: string): string => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;

/** The page's name and the soft line under it: the thing tapped by its own name, then what and
 * where it is; bare ground is its tile. */
export function tileNames(tile: TileView): { title: string; sub: string } {
  const down = tile.z ? `, ${tile.z} level${tile.z > 1 ? 's' : ''} down` : '';
  const where = `Tile ${tile.x}, ${tile.y}`;
  return (
    placeNames(tile) ??
    thingNames(tile, (title, what) => ({
      title,
      sub: what ? `${what} · ${where.toLowerCase()}${down}` : `${where}${down}`,
    })) ?? { title: where, sub: `${cap(tile.ground)}${down}` }
  );
}

type Names = { title: string; sub: string };
type At = (title: string, what?: string) => Names;

/** A place of work, a store or a grave has its own soft line; a grave goes by who lies there. */
function placeNames({ place, find, landMark, works }: TileView): Names | undefined {
  if (!place || find || landMark || works) return undefined;
  if (!place.who) return { title: place.name, sub: place.sub };
  return { title: place.who, sub: `A ${place.name.toLowerCase()} · ${lower(place.sub)}` };
}

/** Whatever else stands, lies or is planned here. */
function thingNames(tile: TileView, at: At): Names | undefined {
  const { piece, room, house, plan } = tile;
  // A found place (6W Slice 6), a mark on the land (6E Slice 8), a works.
  const named = tile.find?.title ?? tile.landMark?.title ?? tile.works?.name;
  if (named) return at(named);
  if (house?.sick && room) return at(house.sick);
  if (tile.field) return at(tile.field.name);
  // A bed goes by the home it stands in.
  if (piece) {
    const name = cap(one(piece.name));
    return piece.owner && room ? at(cap(room.name), name) : at(name, room && `In ${room.name}`);
  }
  if (tile.store) return at(tile.store.name);
  const shaft = shaftTitle(tile);
  if (shaft) return at(shaft);
  return plan && planNames(plan.name, (room ?? house)?.name, at);
}

/** What is planned here, by the whole it belongs to. */
const planNames = (plan: string, whole: string | undefined, at: At): Names =>
  at(cap(whole ?? plan), whole && cap(plan));

const lower = (words: string): string => words.charAt(0).toLowerCase() + words.slice(1);

/** The tile's record, its ways up and down, and the test levers. `notice` is what became of the
 * last dig order here: a line saying it waits for time to run, or the ledger line refusing it. */
export function tileRows(
  tile: TileView,
  depth: number,
  notice: string | LedgerLine | undefined,
  deps: TileDeps,
): HTMLElement[] {
  const { actions } = deps;
  const facts = kvList(factsOf(tile, deps.debug));
  const rows = [
    facts,
    ...magicRows(tile.magic),
    ...keptRows(tile.store?.kept, 'Kept in the store'),
    ...worksDoing(tile, (id) => actions.item(id)),
  ];
  rows.push(...waysOf(tile, actions), ...backsOf(tile, actions));
  if (deps.debug)
    rows.push(...testTools(tile, depth, (kind, arg) => actions.test(tile, kind, arg)));
  rows.push(...linesOf(tile, notice, deps));
  return rows;
}

/** The facts list: what lies here comes first, as it is usually what a tap was after (Morgan,
 * Phase 3 playtest). */
const factsOf = (tile: TileView, debug: boolean): string[][] => [
  ...markFacts(tile),
  ...(tile.find?.rows ?? []),
  ...(tile.goods ?? []).map((g) => ['lying here', g.text]),
  ...(tile.piece || tile.field || tile.shaft || tile.works || tile.place ? [] : landFacts(tile)),
  ...(tile.feature ? [[tile.z ? 'vein' : 'on it', tile.feature]] : []),
  ...storeFacts(tile),
  ...floodFacts(tile),
  ...standingFacts(tile),
  ...(tile.below && !tile.piece && !tile.works ? [['below', tile.below]] : []),
  ...(debug ? [['chunk', `${tile.chunkX}, ${tile.chunkY} · version ${tile.version}`]] : []),
];

/** A dark mark's words (6E Slice 5), and a mark on the land's and what it does (6E Slice 8). */
const markFacts = ({ dark, landMark }: TileView): string[][] => [
  ...(dark ? [['mark', dark.text]] : []),
  ...(landMark ? [['mark', landMark.text]] : []),
  ...(landMark?.does ? [['passing', landMark.does]] : []),
];

/** A tile on the river's flats (6F Slice 8): flooded, walking, flood line, silt; then the works
 * made on it (a ditch, bank, terrace, bridge, adit). */
const floodFacts = (tile: TileView): string[][] => [
  ...(tile.flood ?? []),
  ...(tile.landwork ?? []),
];

const storeFacts = ({ store }: TileView): string[][] =>
  store
    ? [
        ['store', `${store.name.toLowerCase()}: ${store.takes}`],
        ['holds', store.holds],
        ...(store.spoiled ? [['spoiled', store.spoiled]] : []),
      ]
    : [];

/** The Go down and Go up buttons where the tile has stairs or a shaft. */
function waysOf(tile: TileView, actions: PanelActions): HTMLElement[] {
  if (!tile.ways) return [];
  const go = el('div', { class: 'row' });
  if (tile.ways.down) {
    const down = el('button', { type: 'button', class: 'solid' }, `Go down to −${tile.z + 1}`);
    down.addEventListener('click', () => actions.go(tile, tile.z + 1));
    go.append(down);
  }
  if (tile.ways.up) {
    const label = tile.z === 1 ? 'Go up to the surface' : `Go up to −${tile.z - 1}`;
    const up = el('button', { type: 'button', class: 'solid' }, label);
    up.addEventListener('click', () => actions.go(tile, tile.z - 1));
    go.append(up);
  }
  return [go];
}

/** Send back, once, for a house, a shaft or the mill here; the tale of a stone; the life of whoever
 * lies here. */
function backsOf(tile: TileView, actions: PanelActions): HTMLElement[] {
  const rows: HTMLElement[] = [];
  if (tile.house?.back) {
    const back = el('button', { type: 'button', 'data-testid': 'send-back-tile' }, 'Send back');
    back.addEventListener('click', () => actions.sendBack(tile, tile.house!.id, 'sendBack'));
    const row = el('div', { class: 'row' });
    row.append(back);
    rows.push(row);
  }
  const tale = tile.landMark?.tale;
  if (tale) {
    const attrs = { type: 'button', 'data-tale': String(tale), 'data-testid': 'stone-tale' };
    rows.push(el('div', { class: 'row' }, el('button', attrs, 'Read the tale')));
  }
  const life = tile.place?.life;
  if (life) {
    const read = el('button', { type: 'button', 'data-testid': 'grave-life' }, life.words);
    read.addEventListener('click', () => actions.life(life.id));
    rows.push(el('div', { class: 'row' }, read));
  }
  return [
    ...rows,
    ...shaftBack(tile, () => actions.sendBack(tile, tile.shaft!.id, 'sendBackShaft')),
    ...worksBack(tile, (id) => actions.sendBack(tile, id, 'sendBackMill')),
  ];
}

/** A dark mark's line (6E Slice 5 part 2). */
const markLine = ({ dark, landMark }: TileView): [LedgerLine, string][] => [
  ...(dark?.line ? [[dark.line, 'Mark · '] as [LedgerLine, string]] : []),
  ...(landMark?.line ? [[landMark.line, 'Mark · '] as [LedgerLine, string]] : []),
];

/** The notice, then the lines behind what is here and the line that last changed the tile, the
 * newest first. */
function linesOf(
  tile: TileView,
  notice: string | LedgerLine | undefined,
  { lineRow }: TileDeps,
): HTMLElement[] {
  const rows: HTMLElement[] = [];
  if (typeof notice === 'string') rows.push(el('p', { class: 'note' }, notice));
  else if (notice) rows.push(lineRow(notice, 'Not done · '));
  const { store, find, changedBy } = tile;
  // Unseen land (6W Slice 6) says only that: no line changed it that anyone knows of.
  const bare = !(tile.piece || tile.works || tile.place || tile.unseen);
  const lines: [LedgerLine | undefined, string][] = [
    [find?.line, 'Found · '],
    ...markLine(tile),
    ...standingLines(tile),
    ...(tile.goods ?? []).map((g): [LedgerLine | undefined, string] => [g.made, 'Made by · ']),
    [store?.made, 'Store · '],
    [store?.built, 'Built · '],
    [bare ? changedBy : undefined, 'Last changed · '],
  ];
  const known = lines.filter((l): l is [LedgerLine, string] => !!l[0]);
  known.sort((a, b) => b[0].id - a[0].id);
  rows.push(...known.map(([line, label]) => lineRow(line, label)));
  if (bare && !changedBy)
    rows.push(el('p', { class: 'muted' }, 'The line that last changed it is gone.'));
  return rows;
}
