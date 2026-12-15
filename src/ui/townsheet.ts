// The words by the clock and the pages they open (6D Slice 4, V-244): the mood page (P6.6), the
// town page (the stage word: when each stage was reached, what the next waits on, the hall in
// brief) and the hall's page (a tap on the hall, or Show the hall: its room and the last moot);
// since 6D Slice 8 the market page (a tap on a waiting cart or the market cross, or Show the
// market: the carts, what comes next and the lord's market right).
// View only: Show the hall moves the camera, never a person (V-015, V-041). Every word is the
// worker's `TownView` or `MoodView` (GAME-02). Since 6F Slice 8 the River sheet (riversheet.ts),
// opened by the weather words or the river plate.
import type { LedgerLine, MoodView, RiverView, TileView, TownView } from '../worker/index.ts';
import { el } from './dom.ts';
import { moodRows } from './moodsheet.ts';
import { marketRows } from './marketsheet.ts';
import { riverRows } from './riversheet.ts';
import type { Panel } from './panel.ts';

export interface TownDeps {
  panel: Panel;
  /** Centres a surface tile clear of the sheet (the view only). */
  focus(x: number, y: number): void;
  /** A page opened: no person ringed; the bar shows `kind` pressed, if any. */
  opened(kind?: string): void;
}

type Page = 'mood' | 'town' | 'hall' | 'market' | 'river';

/** What the River sheet shows, less the map's flood line. */
const riverShown = (river: RiverView | undefined) => river && { ...river, floodLine: undefined };

const why = (line: number): HTMLElement =>
  el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?');

const MARK = { done: '✓', now: '●', next: '○', later: '○' } as const;
const LEAN_MARK = { known: '●', failing: '◐', open: '○', gone: '×' } as const;

/** The Known for block (6U Slice 8, V-290 q1): each lean known, failing, open or gone. */
function knownRows(view: TownView): HTMLElement[] {
  const k = view.known;
  const rows: HTMLElement[] = [el('p', { class: 'aside' }, k.aside), el('h4', {}, 'Known for')];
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
  private key = '';
  private readonly deps: TownDeps;
  constructor(deps: TownDeps) {
    this.deps = deps;
  }

  /** The snapshot's views; an open page redraws when what it shows has changed. */
  snapshot(mood: MoodView, town: TownView, river: RiverView): void {
    this.mood = mood;
    this.town = town;
    this.river = river;
    const kind = this.deps.panel.kind;
    if (kind === 'mood' || kind === 'town' || kind === 'hall' || kind === 'market') this.draw(kind);
    if (kind === 'river') this.draw(kind);
  }

  /** Opens a page: the mood word's, the stage word's, or the hall's. */
  open(page: Page): void {
    this.key = '';
    this.draw(page);
    this.deps.opened(page === 'hall' || page === 'market' ? undefined : page);
  }

  /** A tap on the map came back as this tile: the hall's tiles open the hall page instead, and a
   * waiting cart's or the market cross's the market page. */
  inspected(tile: TileView): boolean {
    const m = this.town?.market;
    const at = (p: { x: number; y: number }) => p.x === tile.x && p.y === tile.y;
    if (tile.z === 0 && m && (m.spots.some(at) || (m.cross && at(m.cross)))) {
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
    const shown =
      page === 'mood' ? this.mood : page === 'river' ? riverShown(this.river) : this.town;
    const key = JSON.stringify([page, shown]);
    if (key === this.key) return;
    this.key = key;
    if (page === 'mood' && this.mood)
      panel.showView('mood', "The colony's mood", moodRows(this.mood));
    else if (page === 'town' && this.town)
      panel.showView('town', this.town.known.name ?? this.town.word, [
        ...wayRows(this.town),
        ...knownRows(this.town),
        ...this.townRows(this.town),
      ]);
    else if (page === 'hall' && this.town)
      panel.showView('hall', 'The hall', this.hallRows(this.town));
    else if (page === 'market' && this.town)
      panel.showView('market', 'The market', marketRows(this.town.market, this.row));
    else if (page === 'river' && this.river)
      panel.showView('river', 'The river', riverRows(this.river, this.row));
  }

  private row = (line: LedgerLine): HTMLElement => this.deps.panel.lineRow(line);

  private townRows(view: TownView): HTMLElement[] {
    const rows: HTMLElement[] = [
      el(
        'p',
        { class: 'aside' },
        'What the camp has grown into, and what it waits on to grow again. A stage builds nothing itself: it opens new wants on the Build sheet, and the colonists choose where they go.',
      ),
      ...(view.line ? [this.row(view.line)] : []),
      el('h4', {}, 'The way up'),
    ];
    for (const s of view.stages) {
      const body = el('div');
      body.append(el('b', {}, s.name), ' ', el('i', {}, s.when), el('p', {}, s.note));
      const row = el('div', { class: `stg ${s.state}`, 'data-testid': 'town-stage' });
      row.append(el('span', { class: 'mk', 'aria-hidden': 'true' }, MARK[s.state]), body);
      rows.push(row);
    }
    rows.push(el('h4', {}, 'The hall'));
    const hall = view.hall;
    if (!hall)
      return [...rows, el('p', { class: 'muted' }, view.noHall ?? ''), ...this.marketLine(view)];
    rows.push(el('p', {}, `${hall.summary}${hall.plan ? ` ${hall.plan}` : ''}`));
    const moot = el('p', { 'data-testid': 'town-moot' });
    if (hall.last)
      moot.append(`Last moot, ${hall.last.day}: `, el('b', {}, `${hall.last.sum}.`), ' ');
    moot.append(`Next: ${hall.next}.`);
    const show = el('button', { type: 'button', 'data-testid': 'show-hall' }, 'Show the hall');
    show.addEventListener('click', () => {
      this.open('hall');
      this.deps.focus(hall.at.x, hall.at.y);
    });
    return [...rows, moot, el('div', { class: 'row' }, show), ...this.marketLine(view)];
  }

  /** The town page's market line and Show the market (opens its page; moves the view only). */
  private marketLine(view: TownView): HTMLElement[] {
    const m = view.market;
    const n = m.carts.length;
    const p = el(
      'p',
      { 'data-testid': 'town-market' },
      `${n === 1 ? 'One cart' : `${n || 'No'} carts`} this year. ${m.right}`,
    );
    const show = el('button', { type: 'button', 'data-testid': 'show-market' }, 'Show the market');
    show.addEventListener('click', () => {
      this.open('market');
      const spot = m.spots[0] ?? m.cross;
      if (spot) this.deps.focus(spot.x, spot.y);
    });
    return [el('h4', {}, 'The market'), p, el('div', { class: 'row' }, show)];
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
      el('p', { class: 'aside' }, hall.sub),
      fact('Holds', hall.holds),
      fact('Room', hall.room),
      fact('Next moot', hall.next),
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
