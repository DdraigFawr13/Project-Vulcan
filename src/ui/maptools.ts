// The three round buttons on the map (8U Slice 3): the book (Yesterday, Ledger, Region, Stops and
// Saves), the bell, and the map (Names, Go to the green, Below ground); the ▲ level ▼ patch that
// Below ground puts over the map; and + and − on a wide screen. All but the bell move the view or
// open a page; the bell is a colony lever, never an order to one person (V-015, V-041).
import { el } from './dom.ts';

export type BookPage = 'dawn' | 'ledger' | 'region' | 'stops' | 'saves';
const BOOK: readonly [BookPage, string][] = [
  ['dawn', 'Yesterday'],
  ['ledger', 'Ledger'],
  ['region', 'Region'],
  ['stops', 'Stops'],
  ['saves', 'Saves'],
];

export interface MapActions {
  /** Opens a page of the book. */
  book(page: BookPage): void;
  /** The bell (P8 Slice 3, V-378 q2): one tap rings it, a second stands it down. */
  bell(on: boolean): void;
  /** Rings and names everyone on the map, or stops. */
  names(on: boolean): void;
  /** Centres the green, on the surface. */
  green(): void;
  zoom(direction: 1 | -1): void;
  /** One level down (1) or up (-1). */
  level(direction: 1 | -1): void;
  /** Back to the surface. */
  surface(): void;
  /** A list opened here: the bar's lists fold. */
  opened(): void;
}

const plain = (label: string, text: string, onClick: () => void): HTMLButtonElement => {
  const b = el('button', { type: 'button', class: 'round', 'aria-label': label }, text);
  b.addEventListener('click', onClick);
  return b;
};

/** A round button with a sewn picture; `art` names it (cloth-main.css). */
const roundel = (art: string, label: string, test: string): HTMLButtonElement => {
  const attrs = { type: 'button', class: `roundel ${art}`, 'aria-label': label };
  return el('button', { ...attrs, 'data-testid': test, 'aria-pressed': 'false' });
};

export class MapTools {
  /** The round buttons and the list over them. */
  readonly root = el('div', { class: 'hud mapbtns' });
  /** ▲ level ▼ and ✕, over the map's left. */
  readonly levels = el('div', { class: 'hud levels', 'data-testid': 'levels', hidden: '' });
  readonly zoom = el('div', { class: 'hud zoom' });
  readonly unreached = el('div', { class: 'unreached', 'data-testid': 'unreached', hidden: '' });

  private readonly book = roundel('book', 'The book', 'book');
  private readonly bell = roundel('bell', 'Ring the bell', 'bell');
  private readonly map = roundel('map', 'The map', 'map-tools');
  private readonly bookList = el('div', { class: 'maplist', hidden: '' });
  private readonly mapList = el('div', { class: 'maplist', hidden: '' });
  private readonly pages = new Map<string, HTMLButtonElement>();
  private readonly below: HTMLButtonElement;
  private readonly label = el('span', { class: 'level', 'data-testid': 'level' }, 'S');
  private readonly up: HTMLButtonElement;
  private readonly down: HTMLButtonElement;
  private readonly actions: MapActions;
  /** The level on screen. */
  private z = 0;
  /** Below ground was opened, and not closed since. */
  private wanted = false;
  private ringing = false;
  /** The ring sent and not yet seen in a snapshot. */
  private sent: boolean | undefined;

  constructor(actions: MapActions) {
    this.actions = actions;
    for (const [page, label] of BOOK) {
      const b = this.item(this.bookList, `open-${page}`, label, () => actions.book(page));
      if (page === 'stops') b.setAttribute('aria-label', 'What stops play');
      this.pages.set(page, b);
    }
    const names = this.item(this.mapList, 'names', 'Names', () => {
      const on = names.getAttribute('aria-pressed') !== 'true';
      names.setAttribute('aria-pressed', String(on));
      actions.names(on);
    });
    this.item(this.mapList, 'to-green', 'Go to the green', () => actions.green());
    this.below = this.item(this.mapList, 'below-ground', 'Below ground', () => {
      this.wanted = true;
      this.levels.hidden = false;
      if (this.z === 0) actions.level(1);
    });
    this.book.addEventListener('click', () => this.open(this.bookList));
    this.map.addEventListener('click', () => this.open(this.mapList));
    this.bell.addEventListener('click', () => {
      this.fold();
      this.sent = !this.ringing;
      this.showBell(this.sent);
      actions.bell(this.sent);
    });
    this.showBell(false);
    this.root.append(this.bookList, this.mapList, this.book, this.bell, this.map);

    this.up = plain('Level up', '▲', () => actions.level(-1));
    this.down = plain('Level down', '▼', () => actions.level(1));
    const close = plain('Back to the surface', '✕', () => {
      this.wanted = false;
      this.levels.hidden = true;
      actions.surface();
    });
    this.levels.append(this.up, this.label, this.down, close);
    this.zoom.append(
      plain('Zoom in', '+', () => actions.zoom(1)),
      plain('Zoom out', '−', () => actions.zoom(-1)),
    );
  }

  /** A line of a list: it folds the list and does its work. */
  private item(list: HTMLElement, test: string, label: string, act: () => void): HTMLButtonElement {
    const attrs = { type: 'button', 'aria-pressed': 'false', 'data-testid': test };
    const b = el('button', attrs, label);
    b.addEventListener('click', () => {
      this.fold();
      act();
    });
    list.append(b);
    return b;
  }

  private open(list: HTMLElement): void {
    const show = list.hidden;
    this.fold();
    if (!show) return;
    list.hidden = false;
    (list === this.bookList ? this.book : this.map).setAttribute('aria-expanded', 'true');
    this.actions.opened();
  }

  /** A world began or loaded: it is seen from the surface. */
  reset(): void {
    this.wanted = false;
    this.levels.hidden = true;
  }

  /** Folds both lists. */
  fold(): void {
    this.bookList.hidden = this.mapList.hidden = true;
    for (const b of [this.book, this.map]) b.setAttribute('aria-expanded', 'false');
  }

  /** The page that is up: its line in the book, and the book itself, are lit. */
  showPage(kind: string | undefined): void {
    for (const [k, b] of this.pages) b.setAttribute('aria-pressed', String(k === kind));
    this.book.setAttribute('aria-pressed', String(!!kind && this.pages.has(kind)));
  }

  /** The bell as the snapshot has it; a ring just sent shows until the snapshot carries it. */
  setBell(on: boolean): void {
    if (this.sent !== undefined && on !== this.sent) return;
    this.sent = undefined;
    if (on !== this.ringing) this.showBell(on);
  }

  private showBell(on: boolean): void {
    this.ringing = on;
    this.bell.setAttribute('aria-pressed', String(on));
    this.bell.setAttribute('aria-label', on ? 'The bell rings: stand it down' : 'Ring the bell');
  }

  /** Level `z` of `depth` is on screen (0 the surface); `reached` says which levels below have
   * tiles. Below ground can be opened once a shaft or stairs reach a level; until then only test
   * mode (`all`) opens it, as its tools make the first. */
  showLevel(z: number, depth: number, reached: readonly boolean[], all: boolean): void {
    this.z = z;
    this.label.textContent = z === 0 ? 'S' : `−${z}`;
    this.up.disabled = z === 0;
    this.down.disabled = z >= depth;
    const any = all || reached.some(Boolean);
    this.below.disabled = !any;
    this.below.textContent = any ? 'Below ground' : 'Below ground: nothing dug';
    this.levels.hidden = z === 0 && !this.wanted;
    this.unreached.hidden = z === 0 || reached[z - 1] === true;
    const how = `Nothing has been dug down this far. Stairs or a shaft will open level ${z} the first time they reach it.`;
    this.unreached.replaceChildren(el('b', {}, 'Not reached yet'), el('span', {}, how));
  }
}
