// The side panel (a bottom sheet on narrow screens): the tile inspector, the ledger, the save
// list, and the sheets drawn elsewhere (person, Work, Alerts). Shows what the worker and the save store hand
// it; it computes no game rule (GAME-02).
import type { SaveMeta } from '../persist/index.ts';
import type {
  ClockView,
  LedgerLine,
  LeftoversView,
  PersonView,
  StockView,
  TileView,
  ToWorker,
} from '../worker/index.ts';
import { chainHost, keepChains } from './chains.ts';
import { el } from './dom.ts';
import { BOOK, footTabs, type BookPage, type PageParts } from './foot.ts';
import { giftMark } from './giftmarks.ts';
import { LedgerPage } from './ledgerpage.ts';
import { StockSheet } from './stock.ts';
import { testMode } from './testmode.ts';
import { threadHeld } from './thread.ts';
import { animalRows } from './animalsheet.ts';
import { saveRows } from './savesheet.ts';
import type { Tapped } from '../render/index.ts';
import { tileNames, tileRows } from './tilepanel.ts';
import type { TestOrder } from './testtools.ts';

export type PanelKind =
  | 'tile'
  | 'person'
  | 'life'
  | 'people'
  | 'ledger'
  | 'saves'
  | 'region'
  | 'stock'
  | 'work'
  | 'build'
  | 'laws'
  | 'asks'
  | 'item'
  | 'animal'
  | 'alerts'
  | 'dawn'
  | 'town'
  | 'hall'
  | 'market'
  | 'river'
  | 'stops'
  | 'recap'
  | 'danger'
  | 'tale';

/** A tapped thing or place keeps the map in view: a low sheet of at most 40% on a phone. Every
 * other page is tall there (8U Slice 3, FIRELIT_CLOTH q1 and q2). */
const LOW = new Set<PanelKind>(['tile', 'item', 'animal', 'hall', 'market']);

/** Pages that share a menu word, as tabs under its title. */
export type TabPage = 'stock' | 'build' | 'work' | 'people';
const PAGES: readonly (readonly [TabPage, string])[][] = [
  [
    ['stock', 'Goods'],
    ['build', 'Building'],
  ],
  [
    ['people', 'By home'],
    ['work', 'By work'],
  ],
];

/** The worker's answer to a "why?". */
export interface Causes {
  id: number;
  lines: readonly (LedgerLine & { depth: number })[];
}

export interface PanelActions {
  why(id: number): void;
  save(): void;
  exportLedger(): void;
  load(meta: SaveMeta): void;
  remove(meta: SaveMeta): void;
  newGame(seed: string): void;
  /** A test tool (test mode) on the tile shown: dig, mark a tree, add a store tile. */
  test(tile: TileView, kind: TestOrder, arg?: number | string): void;
  /** Send the plan of house `id` (or a shaft's, or the mill's) back: the colony chooses again. */
  sendBack(tile: TileView, id: number, kind: 'sendBack' | 'sendBackShaft' | 'sendBackMill'): void;
  /** Opens the item page of a tool or an ingot stack (view only). */
  item(id: number): void;
  /** The Stock lever: how much of `good` the colony keeps. */
  setStock(good: string, level: string): void;
  /** The Ledger's Chronicle tab: every season and year recap (V-191). */
  chronicle(): HTMLElement[];
  /** Asks the worker for a page: the Ledger's Trips and Legends, a tale's, a danger's. */
  ask(message: ToWorker): void;
  /** A trip line's Show: the camera goes to a surface tile, clear of the sheet; picks nothing. */
  showAt(x: number, y: number): void;
  /** Follows the tile's stairs or shaft to level `z` and inspects the same spot there. */
  go(tile: TileView, z: number): void;
  /** Another page of the same menu word (a tab under the title) or of the book (at the foot). */
  page(kind: TabPage | BookPage): void;
  /** Opens the life of whoever lies in a grave (8P Slice 6). */
  life(id: number): void;
  /** Person `id`, for their face. */
  person(id: number): PersonView | undefined;
  /** Whose face a ledger line wears: the first person it is about. */
  whose(line: LedgerLine): PersonView | undefined;
  close(): void;
  /** What a low sheet is about, outlined on the map (nothing for a tall page). Returns its picture. */
  tapped(of: Tapped | { frame: string } | undefined): HTMLElement | undefined;
  /** A page opened over the map (not a recap or the dawn page, which open by themselves). */
  opened(): void;
}

export const pad = (n: number) => String(n).padStart(2, '0');

/** "Built · 17:10, Day 3 of Bloommonth"; a low sheet's own lines show only "Built · 3 Bloommonth"
 * (cloth-low.css hides the `long` words). */
function whenSpan(c: ClockView, prefix: string): HTMLElement {
  const span = el('span', { class: 'when' }, prefix);
  const long = (text: string) => el('span', { class: 'long' }, text);
  span.append(long(`${pad(c.hour)}:${pad(c.minute)}, Day `), String(c.day), long(' of'));
  span.append(` ${c.monthName}`);
  return span;
}

export class Panel {
  private shown: PanelKind | undefined;
  /** What the sheet shows, to tell a new one from one redrawn in place. */
  private about = '';
  /** The "why?" just tapped and where its chain goes, until the worker answers. */
  private asked: { id: number; at: HTMLElement } | undefined;
  private readonly root = el('aside', { class: 'panel', 'data-testid': 'panel', hidden: '' });
  private readonly title = el('h2');
  private readonly sub = el('p', { class: 'subline', 'data-testid': 'subline' });
  /** The picture of a tapped thing, before its name (8U Slice 6). */
  private readonly picture = el('span', { class: 'patch', hidden: '' });
  /** What stands by the title: a person's pin (8U Slice 3). */
  private readonly beside = el('span', { class: 'beside' });
  /** The tabs of a word with two pages, under the title. */
  private readonly pages = el('div', { class: 'tabs pages', hidden: '' });
  private readonly body = el('div', { class: 'panel-body' });
  /** One person's pages or the book's, as tabs along the foot (8U Slice 5). */
  private readonly foot = el('nav', { class: 'tabs foot', hidden: '', 'aria-label': 'Pages' });
  private readonly actions: PanelActions;
  /** Test mode: the test tools and developer rows (the tile's chunk and version). */
  private readonly debug: boolean;
  private readonly goods: StockSheet;
  private leftovers: LeftoversView = { items: [], game: 0, fish: 0 };
  private latest: readonly StockView[] = [];
  readonly ledger: LedgerPage;

  constructor(parent: HTMLElement, actions: PanelActions, debug = false) {
    this.actions = actions;
    this.debug = debug;
    this.goods = new StockSheet((good, level) => actions.setStock(good, level));
    this.ledger = new LedgerPage(this, actions);
    const close = el('button', { type: 'button', 'aria-label': 'Close panel' }, '✕');
    close.addEventListener('click', () => actions.close());
    const head = el('div', { class: 'panel-head' });
    const names = el('div', { class: 'names' });
    names.append(this.title, this.sub);
    head.append(this.picture, names, this.beside, close);
    this.root.append(head, this.pages, this.body, this.foot);
    this.root.addEventListener('click', (e) => this.onClick(e));
    parent.append(this.root);
  }

  /** Whether the sheet spans the screen, as on a phone; a wide screen docks it beside the map. */
  private spans(): boolean {
    return !this.root.hidden && this.root.offsetWidth > innerWidth * 0.8;
  }

  /** A tall page hides the map (a phone's): a Show on it closes it first. */
  covers(): boolean {
    return this.spans() && !LOW.has(this.shown!);
  }

  /** Screen px a low sheet covers from the bottom of the view, on a phone; else 0. */
  below(): number {
    return this.spans() && !this.covers() ? innerHeight - this.root.getBoundingClientRect().top : 0;
  }

  /** Screen px it covers of the map: from the right beside a wide one, from the bottom on a phone. */
  over(): { right: number; bottom: number } {
    const beside = !this.root.hidden && !this.spans();
    const right = beside ? innerWidth - this.root.getBoundingClientRect().left : 0;
    return { right, bottom: this.below() };
  }

  /** Which view is open, if any. */
  get kind(): PanelKind | undefined {
    return this.shown;
  }

  /** Closes the sheet as its ✕ does. */
  close(): void {
    this.actions.close();
  }

  hide(): void {
    this.shown = undefined;
    this.root.hidden = true;
  }

  /** The tile's record (tilepanel.ts); a pasture, fold, hay meadow or rick tile opens that page
   * (Bundle 3), read-only. */
  showTile(tile: TileView, depth: number, notice?: string | LedgerLine): void {
    if (tile.pasture)
      return this.showView(
        'tile',
        tile.pasture.title,
        animalRows(tile.pasture, (l) => this.lineRow(l)),
        { sub: tile.pasture.who, of: { x: tile.x, y: tile.y } },
      );
    const { title, sub } = tileNames(tile);
    const of = { x: tile.x, y: tile.y };
    this.open('tile', title, of);
    this.sub.textContent = sub;
    this.drawPicture(of);
    const deps = {
      actions: this.actions,
      debug: this.debug,
      lineRow: (l: LedgerLine, prefix?: string) => this.lineRow(l, prefix),
    };
    this.body.replaceChildren(...tileRows(tile, depth, notice, deps));
  }

  /** The Goods page (P2.4): how much of each good the colony keeps. */
  showStock(): void {
    this.open('stock', 'Stores');
    this.goods.begin();
    this.setStock(this.latest);
  }

  /** Each snapshot's stock, into an open Goods page. */
  setStock(stock: readonly StockView[], leftovers = this.leftovers): void {
    [this.latest, this.leftovers] = [stock, leftovers];
    if (this.shown === 'stock' && !threadHeld()) this.goods.draw(this.body, stock, leftovers);
  }

  /** A sheet drawn elsewhere (the person, Work and Alerts sheets): its title and its rows. */
  showView(
    kind: PanelKind,
    title: string,
    rows: readonly HTMLElement[],
    { beside = [], sub = '', foot, of, same }: PageParts = {},
  ): void {
    this.open(kind, title, of, same);
    this.beside.replaceChildren(...beside);
    this.sub.textContent = sub;
    if (foot) this.drawFoot(foot);
    // Redrawn in place, a page keeps its picture: the view may have moved off the thing since.
    if (of && !this.picture.firstChild) this.drawPicture(of);
    this.body.replaceChildren(...rows);
  }

  /** Runs `draw`, which shows the open view again; the chains open in it stay open. */
  redraw(draw: () => void): void {
    keepChains(this.body, draw);
  }

  /** New rows at the top of the open view; the rest, and any chain open on them, stay put. */
  prepend(rows: readonly HTMLElement[]): void {
    this.body.prepend(...rows);
  }

  /** The causes behind line `id` as a chain of rows, its root marked. */
  private chain({ id, lines }: Causes): HTMLElement {
    const chain = el('div', { class: 'chain', 'data-testid': 'chain', 'data-for': String(id) });
    for (const line of lines) {
      const row = this.lineRow(line, '', false);
      row.style.setProperty('--depth', String(line.depth));
      if (!line.causes.length && !line.older) row.querySelector('.when')!.append(' · the root');
      chain.append(row);
    }
    return chain;
  }

  /** Opens the causes of line `id` under each place it is shown. Returns what makes one more such
   * chain, for the decision card. */
  showCauses({ id, lines }: Causes): () => HTMLElement {
    // The panel's own rows (not rows inside another line's open chain) and the place that was
    // tapped, wherever it sits (a memory, a lean link).
    const hosts = new Set(this.body.querySelectorAll<HTMLElement>(`:scope > [data-line="${id}"]`));
    if (this.asked?.id === id && this.body.contains(this.asked.at)) hosts.add(this.asked.at);
    this.asked = undefined;
    for (const host of hosts) {
      host.querySelector(`:scope > .chain[data-for="${id}"]`)?.remove();
      host.append(this.chain({ id, lines }));
    }
    return () => this.chain({ id, lines });
  }

  showSaves(seed: string, saves: readonly SaveMeta[], problem = ''): void {
    const rows = saveRows(seed, saves, problem, this.actions, this.debug);
    this.showView('saves', 'Saves', rows, { sub: 'Kept on this device.' });
  }

  private open(kind: PanelKind, title: string, of?: PageParts['of'], same?: number): void {
    // A new sheet starts at its top; one redrawn in place keeps its place. A hidden sheet cannot
    // scroll, so it is shown first.
    // Two things can share a name (two beds), so what it is about counts too.
    const about = JSON.stringify([kind, same ?? title, of]);
    const top = this.root.hidden || this.about !== about;
    this.about = about;
    this.shown = kind;
    this.root.dataset['kind'] = kind;
    this.root.classList.toggle('low', LOW.has(kind));
    this.drawPages(kind);
    this.title.textContent = title;
    this.beside.replaceChildren();
    this.sub.textContent = '';
    // An item's page leaves the outline of the tile it was opened from.
    if (top && kind === 'item') this.picture.replaceChildren();
    else if (top) this.drawPicture(undefined);
    this.drawFoot(this.bookFoot(kind));
    this.root.hidden = false;
    if (top) this.root.scrollTop = 0;
    // The Alerts are drawn only when asked for, so a tap on them counts though they are open.
    if ((top || kind === 'alerts') && kind !== 'recap' && kind !== 'dawn') this.actions.opened();
  }

  /** The tapped thing beside its name, and its outline on the map. */
  private drawPicture(of: Tapped | { frame: string } | undefined): void {
    const picture = this.actions.tapped(of);
    this.picture.hidden = !picture;
    this.picture.replaceChildren(...(picture ? [picture] : []));
  }

  /** The book's pages, under each of them. */
  private bookFoot(kind: PanelKind): PageParts['foot'] {
    if (!BOOK.some(([k]) => k === kind)) return undefined;
    const tabs = BOOK.map(([id, label]) => ({ id, label, attrs: { 'data-testid': `book-${id}` } }));
    return { tabs, on: kind, pick: (id) => id !== kind && this.actions.page(id as BookPage) };
  }

  private drawFoot(foot: PageParts['foot']): void {
    this.foot.hidden = !foot;
    this.foot.replaceChildren(...(foot ? footTabs(foot.tabs, foot.on, foot.pick) : []));
  }

  /** The tabs of the menu word this page is under, when it has two pages. */
  private drawPages(kind: PanelKind): void {
    const set = PAGES.find((p) => p.some(([k]) => k === kind));
    this.pages.hidden = !set;
    if (!set) return;
    const tabs = set.map(([k, label]) => {
      const attrs = { type: 'button', 'aria-pressed': String(k === kind) };
      const b = el('button', { ...attrs, 'data-testid': `open-${k}` }, label);
      b.addEventListener('click', () => k !== kind && this.actions.page(k));
      return b;
    });
    this.pages.replaceChildren(...tabs);
  }

  /** A ledger line: its number, when, its text, the choice it came of, and "why?" if it has causes. */
  lineRow(line: LedgerLine, prefix = '', why = true): HTMLElement {
    const row = el('div', { class: 'line', 'data-line': String(line.id) });
    row.append(el('b', { class: 'no' }, `#${line.id}`), whenSpan(line.clock, prefix));
    const text = el('span', {}, line.text);
    if (line.mark) text.prepend(giftMark(line.mark));
    if (line.chose) text.append(' ', el('i', { class: 'chose' }, line.chose));
    if (why && line.why) {
      text.append(' ');
      text.append(
        el('button', { type: 'button', class: 'why', 'data-why': String(line.id) }, 'why?'),
      );
    }
    row.append(text);
    return row;
  }

  private onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const why = target.dataset['why'];
    const tale = target.closest<HTMLElement>('[data-tale]')?.dataset['tale'];
    if (tale) this.actions.ask({ type: 'tale', id: Number(tale) });
    else if (why) {
      const at = chainHost(target);
      const open = at.querySelector(`:scope > .chain[data-for="${why}"]`);
      if (open) open.remove();
      else {
        this.asked = { id: Number(why), at };
        this.actions.why(Number(why));
      }
    } else if (target.dataset['act'] === 'save') this.actions.save();
    else if (target.dataset['act'] === 'export') this.actions.exportLedger();
    else if (target.dataset['act'] === 'testmode') testMode(!this.debug);
  }
}
