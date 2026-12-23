// The side panel (a bottom sheet on narrow screens): the tile inspector, the ledger, the save
// list, and the sheets drawn elsewhere (person, Work, Alerts). Shows what the worker and the save store hand
// it; it computes no game rule (GAME-02).
import type { SaveMeta } from '../persist/index.ts';
import type {
  ClockView,
  LedgerLine,
  LeftoversView,
  RegionView,
  StockView,
  TileView,
  TripsView,
} from '../worker/index.ts';
import { chainHost, keepChains } from './chains.ts';
import { el } from './dom.ts';
import { footTabs, type PageParts } from './foot.ts';
import { giftMark } from './giftmarks.ts';
import { regionRows } from './regionmap.ts';
import { StockSheet } from './stock.ts';
import { testMode } from './testmode.ts';
import { threadHeld } from './thread.ts';
import { animalRows } from './animalsheet.ts';
import { saveRows } from './savesheet.ts';
import { tileRows, tileTitle } from './tilepanel.ts';
import { tripRows } from './triprows.ts';
import type { TestOrder } from './testtools.ts';

export type PanelKind =
  | 'tile'
  | 'person'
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
  | 'recap';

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

type LedgerTab = 'lines' | 'chronicle' | 'trips';
const TRIP_LINE = /^land\.|^work\.tookUpScouting(Beyond)?$/;

/** The ledger panel keeps this many newest lines; the full ledger is in saves and the export. */
export const LEDGER_LINES = 200;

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
  /** The Ledger's Trips tab asks the worker for its view (6W Slice 6). */
  trips(): void;
  /** A trip line's Show: the camera goes to a surface tile, clear of the sheet; picks nothing. */
  showAt(x: number, y: number): void;
  /** Follows the tile's stairs or shaft to level `z` and inspects the same spot there. */
  go(tile: TileView, z: number): void;
  /** Another page of the same menu word (a tab under the title). */
  page(kind: TabPage): void;
  close(): void;
  /** A page opened over the map (not a recap or the dawn page, which open by themselves). */
  opened(): void;
}

export const pad = (n: number) => String(n).padStart(2, '0');
const when = (c: ClockView) => `${pad(c.hour)}:${pad(c.minute)}, Day ${c.day} of ${c.monthName}`;

export class Panel {
  private shown: PanelKind | undefined;
  /** The "why?" just tapped and where its chain goes, until the worker answers. */
  private asked: { id: number; at: HTMLElement } | undefined;
  private readonly root = el('aside', { class: 'panel', 'data-testid': 'panel', hidden: '' });
  private readonly title = el('h2');
  private readonly sub = el('p', { class: 'subline' });
  /** What stands by the title: a person's pin (8U Slice 3). */
  private readonly beside = el('span', { class: 'beside' });
  /** The tabs of a word with two pages, under the title. */
  private readonly pages = el('div', { class: 'tabs pages', hidden: '' });
  private readonly body = el('div', { class: 'panel-body' });
  /** One person's pages, as tabs along the foot (8U Slice 5). */
  private readonly foot = el('nav', { class: 'tabs foot', hidden: '', 'aria-label': 'Pages' });
  private readonly actions: PanelActions;
  /** Test mode: the test tools and developer rows (the tile's chunk and version). */
  private readonly debug: boolean;
  private readonly goods: StockSheet;
  private leftovers: LeftoversView = { items: [], game: 0, fish: 0 };
  private latest: readonly StockView[] = [];
  /** The Ledger's open tab, its lines and the list under its tabs. */
  private ledgerTab: LedgerTab = 'lines';
  private ledgerLines: readonly LedgerLine[] = [];
  private readonly ledgerList = el('div', { class: 'ledgerlist' });

  constructor(parent: HTMLElement, actions: PanelActions, debug = false) {
    this.actions = actions;
    this.debug = debug;
    this.goods = new StockSheet((good, level) => actions.setStock(good, level));
    const close = el('button', { type: 'button', 'aria-label': 'Close panel' }, '✕');
    close.addEventListener('click', () => actions.close());
    const head = el('div', { class: 'panel-head' });
    const names = el('div', { class: 'names' });
    names.append(this.title, this.sub);
    head.append(names, this.beside, close);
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
      );
    this.open('tile', tileTitle(tile));
    const deps = {
      actions: this.actions,
      debug: this.debug,
      lineRow: (l: LedgerLine, prefix?: string) => this.lineRow(l, prefix),
    };
    this.body.replaceChildren(...tileRows(tile, depth, notice, deps));
  }

  /** The region map, read-only, with the settled valley marked; a tapped site shows who lives there. */
  showRegion(region: RegionView, site: number, detail?: Parameters<typeof regionRows>[2]): void {
    this.open('region', 'Region');
    this.body.replaceChildren(...regionRows(region, site, detail));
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
    { beside = [], sub = '', foot }: PageParts = {},
  ): void {
    this.open(kind, title);
    this.beside.replaceChildren(...beside);
    this.sub.textContent = sub;
    if (foot) this.foot.replaceChildren(...footTabs(foot.tabs, foot.on, foot.pick));
    this.foot.hidden = !foot;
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

  /** A panel with a title and one line of text. */
  showNote(title: string, text: string): void {
    this.open('region', title);
    this.body.replaceChildren(el('p', {}, text));
  }

  /** The Ledger: its lines, newest first, (V-191) its Chronicle of recaps, or (6W Slice 6) its
   * Trips, filled when the worker answers. */
  showLedger(lines = this.ledgerLines, tab: LedgerTab = 'lines'): void {
    this.open('ledger', 'Ledger');
    [this.ledgerLines, this.ledgerTab] = [lines, tab];
    const tabs = el('div', { class: 'tabs', role: 'tablist' });
    for (const [t, label] of [
      ['lines', 'Lines'],
      ['chronicle', 'Chronicle'],
      ['trips', 'Trips'],
    ] as const) {
      const b = el(
        'button',
        { type: 'button', 'aria-pressed': String(t === tab), 'data-testid': `ledger-${t}` },
        label,
      );
      b.addEventListener('click', () => this.showLedger(this.ledgerLines, t));
      tabs.append(b);
    }
    this.ledgerList.replaceChildren(...(tab === 'chronicle' ? this.actions.chronicle() : []));
    this.body.replaceChildren(tabs, this.ledgerList);
    if (tab === 'trips') this.actions.trips();
    this.addLines(lines);
  }

  /** Whether the Ledger's Trips tab is open, so new trip lines ask for it again. */
  get tripsOpen(): boolean {
    return this.shown === 'ledger' && this.ledgerTab === 'trips';
  }

  /** The worker's Trips view, into an open Trips tab. */
  showTrips(view: TripsView): void {
    if (!this.tripsOpen) return;
    const show = (x: number, y: number) => this.actions.showAt(x, y);
    this.ledgerList.replaceChildren(...tripRows(view, (l) => this.lineRow(l), show));
  }

  /** New lines at the top of an open ledger, keeping the newest `LEDGER_LINES`. */
  addLines(lines: readonly LedgerLine[]): void {
    // An open Trips tab asks again when one of its trips gets a line (6W Slice 6).
    if (this.tripsOpen && lines.some((l) => TRIP_LINE.test(l.type))) this.actions.trips();
    if (this.shown !== 'ledger' || this.ledgerTab !== 'lines') return;
    const list = this.ledgerList;
    for (const line of lines) list.prepend(this.lineRow(line));
    while (list.childElementCount > LEDGER_LINES) list.lastElementChild!.remove();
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
    this.open('saves', 'Saves');
    this.body.replaceChildren(...saveRows(seed, saves, problem, this.actions, this.debug));
  }

  private open(kind: PanelKind, title: string): void {
    // A new sheet starts at its top; one redrawn in place keeps its place. A hidden sheet cannot
    // scroll, so it is shown first.
    const top = this.root.hidden || this.shown !== kind || this.title.textContent !== title;
    this.shown = kind;
    this.root.dataset['kind'] = kind;
    this.root.classList.toggle('low', LOW.has(kind));
    this.drawPages(kind);
    this.title.textContent = title;
    this.beside.replaceChildren();
    this.sub.textContent = '';
    this.foot.hidden = true;
    this.root.hidden = false;
    if (top) this.root.scrollTop = 0;
    // The Alerts are drawn only when asked for, so a tap on them counts though they are open.
    if ((top || kind === 'alerts') && kind !== 'recap' && kind !== 'dawn') this.actions.opened();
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
    row.append(
      el('b', { class: 'no' }, `#${line.id}`),
      el('span', { class: 'when' }, `${prefix}${when(line.clock)}`),
    );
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
    if (why) {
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
