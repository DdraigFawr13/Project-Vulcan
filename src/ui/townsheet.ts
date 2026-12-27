// The valley's page (8U Slice 3), opened by the menu's Valley, the top line or the mood word: the
// mood and what moves it (P6.6), the town's way, what it is known for, the way up through the
// stages (6D Slice 4, V-244), then doors to the river (6F Slice 8), the hall (its room and the last
// moot; also a tap on the hall) and the market (6D Slice 8: the carts, what comes next and the
// lord's market right; also a tap on a waiting cart or the market cross). View only: a door moves
// the camera at most, never a person (V-015, V-041). Every word is the worker's (GAME-02).
import type { DangersView, LedgerLine, MoodView, RiverView } from '../worker/index.ts';
import type { TileView, ToWorker, TownView } from '../worker/index.ts';
import { el } from './dom.ts';
import { wallRows } from './legends.ts';
import { moodRows } from './moodsheet.ts';
import { marketRows } from './marketsheet.ts';
import { riverRows } from './riversheet.ts';
import type { Panel } from './panel.ts';

export interface TownDeps {
  panel: Panel;
  /** Centres a surface tile clear of the sheet (the view only). */
  focus(x: number, y: number): void;
  /** Asks for the list of dangers. */
  send(message: ToWorker): void;
  /** A page opened: no person ringed; the menu lights its word. */
  opened(): void;
  /** The valley's name until the town has one of its own. */
  place(): string;
}

type Page = 'town' | 'hall' | 'market' | 'river';

/** What the River sheet shows, less the map's flood line. */
const riverShown = (river: RiverView | undefined) => river && { ...river, floodLine: undefined };

const why = (line: number): HTMLElement =>
  el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?');

const MARK = { done: '✓', now: '●', next: '○', later: '○' } as const;
const LEAN_MARK = { known: '●', failing: '◐', open: '○', gone: '×' } as const;

/** The Known for block (6U Slice 8, V-290 q1): each lean known, failing, open or gone. */
function knownRows(view: TownView): HTMLElement[] {
  const k = view.known;
  const rows: HTMLElement[] = [el('h4', {}, 'Known for'), el('p', { class: 'aside' }, k.aside)];
  if (!k.leans.length)
    rows.push(el('p', { class: 'muted' }, 'The land has opened nothing to be known for yet.'));
  for (const l of k.leans) {
    const body = el('div');
    const note = el('p', {}, l.note ? `${l.note} ` : '');
    if (l.why) note.append(why(l.why));
    body.append(el('b', {}, l.word.charAt(0).toUpperCase() + l.word.slice(1)), ' ');
    body.append(el('i', {}, l.when), note);
    const row = el('div', { class: `stg lean ${l.state}`, 'data-testid': 'town-lean' });
    row.append(el('span', { class: 'mk', 'aria-hidden': 'true' }, LEAN_MARK[l.state]), body);
    rows.push(row);
  }
  return rows;
}

/** The town's way (6E Slice 8, V-329): the town path that holds, why with its line, what it leans,
 * what would end it, then the ways walked before. */
function wayRows(view: TownView): HTMLElement[] {
  const w = view.way;
  if (!w) return [];
  const rows: HTMLElement[] = [el('h4', {}, w.head)];
  if (w.now) rows.push(el('p', { class: 'muted' }, w.now));
  if (w.epithet) {
    const p = el('p', { 'data-testid': 'town-way' });
    p.append(el('b', {}, w.epithet), `, ${w.since ?? ''}${w.why ? `: ${w.why}` : ''}. `);
    if (w.line) p.append(why(w.line.id));
    rows.push(p);
    if (w.lean) rows.push(el('p', { class: 'aside' }, w.lean));
    if (w.ends) rows.push(el('p', { class: 'aside' }, w.ends));
  }
  if (w.before.length)
    rows.push(el('h4', {}, w.beforeHead), ...w.before.map((t) => el('p', {}, t)));
  else if (w.none) rows.push(el('p', { class: 'muted' }, w.none));
  return rows;
}

export class TownSheet {
  private mood: MoodView | undefined;
  private town: TownView | undefined;
  private river: RiverView | undefined;
  private dangers = '';
  private key = '';
  /** The cart or cross tapped, for the market page's picture; none when a door opened it. */
  private stall: { x: number; y: number } | undefined;
  /** The mood's block, redrawn on its own: it moves more often than the rest of the page. */
  private readonly moodBox = el('div', { class: 'moodbox' });
  private moodKey = '';
  private readonly deps: TownDeps;
  constructor(deps: TownDeps) {
    this.deps = deps;
  }

  /** The snapshot's views; an open page redraws when what it shows has changed. */
  snapshot(mood: MoodView, town: TownView, river: RiverView, dangers: DangersView): void {
    this.dangers = dangers.count;
    this.mood = mood;
    this.town = town;
    this.river = river;
    const kind = this.deps.panel.kind;
    if (kind === 'town' || kind === 'hall' || kind === 'market') this.draw(kind);
    if (kind === 'river') this.draw(kind);
  }

  /** Opens a page: the valley's, or one behind its doors. */
  open(page: Page): void {
    this.key = '';
    this.draw(page);
    this.deps.opened();
  }

  /** A tap on the map came back as this tile: the hall's tiles open the hall page instead, and a
   * waiting cart's or the market cross's the market page. */
  inspected(tile: TileView): boolean {
    const m = this.town?.market;
    const at = (p: { x: number; y: number }) => p.x === tile.x && p.y === tile.y;
    if (tile.z === 0 && m && (m.spots.some(at) || (m.cross && at(m.cross)))) {
      this.stall = { x: tile.x, y: tile.y };
      this.open('market');
      return true;
    }
    const hall = this.town?.hall;
    if (tile.z !== 0 || !hall || !tile.house || !hall.houses.includes(tile.house.id)) return false;
    this.open('hall');
    return true;
  }

  private draw(page: Page): void {
    const { panel } = this.deps;
    if (page === 'town') this.drawMood();
    const key = JSON.stringify([page, ...this.drawnFrom(page)]);
    if (key === this.key) return;
    this.key = key;
    const { town } = this;
    if (page === 'town' && town)
      panel.showView('town', town.known.name ?? this.deps.place(), [
        this.moodBox,
        ...wayRows(town),
        ...knownRows(town),
        ...this.townRows(town),
      ]);
    else if (page === 'hall' && this.town)
      panel.showView('hall', 'The hall', this.hallRows(this.town), {
        sub: this.town.hall?.sub,
        of: this.town.hall?.box,
      });
    else if (page === 'market' && this.town)
      panel.showView('market', 'The market', marketRows(this.town.market, this.row), {
        sub: this.town.market.sub,
        of: this.stall ?? this.town.market.spots[0] ?? this.town.market.cross,
      });
    else if (page === 'river' && this.river)
      panel.showView('river', 'The river', riverRows(this.river, this.row));
  }

  /** What a page draws from, so that news of anything else leaves its open "why?" alone. */
  private drawnFrom(page: Page): unknown[] {
    if (page === 'river') return [riverShown(this.river)];
    if (page === 'hall') return [this.town?.hall, this.town?.noHall];
    if (page === 'market') return [this.town?.market];
    return [this.town, this.river?.rows[0], this.dangers];
  }

  private drawMood(): void {
    const key = JSON.stringify(this.mood);
    if (!this.mood || key === this.moodKey) return;
    this.moodKey = key;
    this.moodBox.replaceChildren(...moodRows(this.mood));
  }

  private row = (line: LedgerLine): HTMLElement => this.deps.panel.lineRow(line);

  private townRows(view: TownView): HTMLElement[] {
    const rows: HTMLElement[] = [
      el('h4', {}, 'The way up'),
      el(
        'p',
        { class: 'aside' },
        'What the camp has grown into, and what it waits on to grow again. A stage builds nothing itself: it opens new wants under Stores, Building, and the colonists choose where they go.',
      ),
      ...(view.line ? [this.row(view.line)] : []),
    ];
    for (const s of view.stages) {
      const body = el('div');
      body.append(el('b', {}, s.name), ' ', el('i', {}, s.when), el('p', {}, s.note));
      const row = el('div', { class: `stg ${s.state}`, 'data-testid': 'town-stage' });
      row.append(el('span', { class: 'mk', 'aria-hidden': 'true' }, MARK[s.state]), body);
      rows.push(row);
    }
    return [...rows, el('h4', {}, 'Go and see'), this.doors(view)];
  }

  /** A door to each place's page: its name over a word on how it stands. */
  private doors(view: TownView): HTMLElement {
    const { hall, market } = view;
    const n = market.carts.length;
    const box = el('div', { class: 'doors' });
    const spot = market.spots[0] ?? market.cross;
    const now = this.river?.rows[0]?.[1] ?? '';
    for (const [page, name, says, at] of [
      ['river', 'The river', now, undefined],
      ['hall', 'The hall', hall?.summary ?? view.noHall ?? '', hall?.at],
      ['market', 'The market', `${n === 1 ? 'One cart' : `${n || 'No'} carts`} this year`, spot],
    ] as const) {
      const b = el('button', { type: 'button', class: page, 'data-testid': `show-${page}` });
      b.append(el('b', {}, name), el('small', {}, says));
      b.addEventListener('click', () => {
        this.stall = undefined;
        this.open(page);
        if (at) this.deps.focus(at.x, at.y);
      });
      box.append(b);
    }
    // The dangers' page is asked of the worker, like a tapped thing's (P8 Slice 10).
    const b = el('button', { type: 'button', class: 'dangersdoor', 'data-testid': 'show-dangers' });
    b.append(el('b', {}, 'Dangers'), el('small', {}, this.dangers));
    b.addEventListener('click', () => this.deps.send({ type: 'danger', id: 0 }));
    box.append(b);
    return box;
  }

  private hallRows(view: TownView): HTMLElement[] {
    const hall = view.hall;
    if (!hall) return [el('p', { class: 'muted' }, view.noHall ?? '')];
    const fact = (key: string, value: string): HTMLElement => {
      const row = el('div', { class: 'prow animal', 'data-testid': 'hall-row' });
      row.append(el('b', {}, key), el('span', {}, value));
      return row;
    };
    const rows = [
      ...wallRows(hall.wall),
      fact('Holds', hall.holds),
      fact('Room', hall.room),
      fact('Next moot', hall.next),
      el('p', { class: 'aside' }, hall.page),
      ...(hall.plan ? [el('p', {}, hall.plan)] : []),
    ];
    const m = hall.last;
    if (!m) return [...rows, el('p', { class: 'muted' }, 'No moot has met here yet.')];
    rows.push(
      el('h4', { 'data-testid': 'hall-moot' }, `The last moot · ${m.day}`),
      el('p', { class: 'aside' }, `${m.sum}.`),
    );
    if (m.came || m.outside) {
      const came = el('p', {}, m.came);
      if (m.outside)
        came.append(m.came ? '; ' : '', el('b', {}, m.outside), ' stood outside the door.');
      else came.append('.');
      rows.push(el('p', { class: 'group' }, 'Came'), came);
    }
    if (m.stayed.length) rows.push(el('p', { class: 'group' }, 'Stayed home'));
    for (const s of m.stayed) {
      const say = el('p', {}, `${s.why} `);
      if (s.line) say.append(why(s.line));
      const block = el('div', { class: 'ans', 'data-testid': 'hall-stayed' });
      block.append(el('span', { class: 'who' }, s.name), say);
      rows.push(block);
    }
    if (m.heard.length) rows.push(el('p', { class: 'group' }, 'Heard'), ...m.heard.map(this.row));
    return rows;
  }
}
