// Legends on screen (P8 Slice 11, V-446): the page of one tale, the boards on the hall's page and the
// Ledger's Legends tab. The boards' pictures are the baked sheet `boards.png` (boardkinds.ts). A tap
// on anything with `data-tale` opens that tale's page (panel.ts). Every word is the worker's (GAME-02).
import type { BoardArt, LegendsView, TalePage, ToWorker, WallView } from '../worker/index.ts';
import { BOARD_KINDS, BOARD_LEVELS } from './boardkinds.ts';
import { el, whyButton } from './dom.ts';

export interface LegendActions {
  /** Opens the life of one of the dead. */
  life(id: number): void;
}

/** The dyes of the cards, in turn. */
const DYES = 6;
/** How many boards the hall's page shows before the rest is asked for. */
const NEWEST = 3;

/** A small link to a tale's page, beside its words. */
export const taleLink = (story: number): HTMLElement =>
  el(
    'button',
    { type: 'button', class: 'why', 'data-tale': String(story), 'data-testid': 'tale-link' },
    'the tale',
  );

/** The carved board of a tale, its width set by where it hangs. */
function board({ kind, level }: BoardArt): HTMLElement {
  const box = el('span', { class: 'board', 'aria-hidden': 'true', 'data-board': kind });
  const row = BOARD_KINDS.findIndex((k) => k === kind);
  const y = (100 * row) / (BOARD_KINDS.length - 1);
  box.style.backgroundPosition = `${(100 * level) / (BOARD_LEVELS - 1)}% ${y}%`;
  box.style.backgroundSize = `${100 * BOARD_LEVELS}% ${100 * BOARD_KINDS.length}%`;
  return box;
}

const head = (text: string): HTMLElement => el('h3', { class: 'seamed' }, text);

/** Words with their "why?", if a line stands behind them. */
function told(text: string, why: number, attrs: Record<string, string> = {}): HTMLElement {
  const p = el('p', { ...attrs, 'data-line': String(why) }, text);
  if (why) p.append(' ', whyButton(why));
  return p;
}

/** A tale's page: the words most tell beside its picture, then what happened, how it grew and where
 * it stands. */
export function taleRows(page: TalePage, ask: (message: ToWorker) => void): HTMLElement[] {
  const said = el('div', { class: 'taletop' });
  if (page.art) said.append(board(page.art));
  said.append(el('p', { class: 'taletold', 'data-testid': 'tale-told' }, page.told));
  const cord = el('div', { class: 'ownledger', 'data-testid': 'tale-grew' });
  for (const g of page.grew) {
    const row = el('div', { class: 'sewnline', 'data-line': String(g.why) });
    const text = el('p', {}, el('b', {}, g.day));
    text.append(` ${g.text} `, ...(g.why ? [whyButton(g.why)] : []));
    row.append(el('span', { class: 'at', 'aria-hidden': 'true' }, el('i')), text);
    cord.append(row);
  }
  const rows = [
    said,
    el('p', { class: 'aside', 'data-testid': 'tale-knows' }, page.knows),
    head('What happened'),
    ...page.truth.map((t) => told(t.text, t.why, { 'data-testid': 'tale-truth' })),
  ];
  const { danger } = page;
  if (danger) {
    const b = el('button', { type: 'button', 'data-testid': 'tale-danger' }, danger.words);
    b.addEventListener('click', () => ask({ type: 'danger', id: danger.id }));
    rows.push(el('div', { class: 'row' }, b));
  }
  if (page.grew.length) rows.push(head('How it grew'), cord);
  rows.push(head('Where it stands'), el('p', { 'data-testid': 'tale-stands' }, page.stands));
  return rows;
}

/** The boards on the hall's page: the newest three in a row, the rest behind a button. */
export function wallRows({ boards, note }: WallView): HTMLElement[] {
  const plate = (b: WallView['boards'][number]) => {
    const attrs = { type: 'button', 'data-tale': String(b.story), 'data-testid': 'hall-board' };
    const button = el('button', { ...attrs, class: 'hangs' }, board(b.art));
    button.append(el('span', {}, b.title));
    return button;
  };
  const rows: HTMLElement[] = [];
  if (boards.length) {
    const wall = el('div', { class: 'hallwall' });
    wall.append(...boards.slice(0, NEWEST).map(plate));
    rows.push(wall);
    const older = boards.slice(NEWEST);
    if (older.length) {
      const words = older.length === 1 ? 'One older board' : `${older.length} older boards`;
      const more = el('button', { type: 'button', 'data-testid': 'hall-older' }, words);
      const row = el('div', { class: 'row' }, more);
      more.addEventListener('click', () => {
        wall.append(...older.map(plate));
        row.remove();
      });
      rows.push(row);
    }
  }
  return [...rows, el('p', { class: 'aside', 'data-testid': 'hall-wall' }, note)];
}

/** The Legends tab: a card for each tale that stands, then one for each of the dead. */
export function legendRows(view: LegendsView, actions: LegendActions): HTMLElement[] {
  const dye = (card: HTMLElement, i: number) =>
    card.style.setProperty('--dye', `var(--dye-${(i % DYES) + 1})`);
  const tales = view.tales.map((t, i) => {
    const attrs = { type: 'button', class: 'annal', 'data-tale': String(t.story) };
    const card = el('button', { ...attrs, 'data-testid': 'legend' });
    dye(card, i + 1);
    card.append(el('small', {}, t.top), el('b', {}, t.title), el('i', {}, t.text));
    if (t.lost) card.append(el('small', {}, t.lost));
    return card;
  });
  const dead = view.dead.map((d, i) => {
    const card = el('div', { class: 'annal ofdead', 'data-testid': 'legend-dead' });
    dye(card, i + 2);
    card.append(el('small', {}, d.top), el('b', {}, d.name));
    const how = told(d.text, d.why);
    if (d.life) {
      const read = el('button', { type: 'button', class: 'why', 'data-testid': 'dead-life' });
      read.append(d.life);
      read.addEventListener('click', () => actions.life(d.person));
      how.append(' ', read);
    }
    card.append(how);
    return card;
  });
  const none = (text: string) => el('p', { class: 'muted' }, text);
  return [
    head('Tales that stand'),
    ...(tales.length ? tales : [none('No tale has a song, a stone, a byname or a board yet.')]),
    head('Our dead'),
    ...(dead.length ? dead : [none('Nobody has died here yet.')]),
  ];
}
