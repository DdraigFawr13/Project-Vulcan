// The book's Yesterday (P2.9, 8U Slice 5): each morning, the day before in numbers, from the worker's
// tally, what the store holds, and from the ledger the tales told and who declined what. It opens by itself only at 1×, with no other sheet up, so a
// fast run is never interrupted; the book → Yesterday opens it at any time. Shows; decides nothing.
import type { LedgerLine, PersonView, YesterdayView } from '../worker/index.ts';
import { el, whyButton } from './dom.ts';
import { sewnLine } from './ledgerlines.ts';
import type { Panel } from './panel.ts';

const KEY = 'vulcan.dawnPage';
/** The most tales told yesterday that the page repeats, the newest. */
const TALES = 3;

const shownAtDawn = (): boolean => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true; // storage blocked: the page still shows
  }
};

export class Dawn {
  private yesterday: YesterdayView | undefined;
  /** The day last seen; undefined until the first snapshot of a world, which is not news. */
  private seen: string | undefined;
  private readonly panel: Panel;
  private readonly lines: () => readonly LedgerLine[];
  private readonly whose: (line: LedgerLine) => PersonView | undefined;

  /** The page opened by itself: the menu and the book follow. */
  private readonly opened: () => void;

  constructor(
    panel: Panel,
    lines: () => readonly LedgerLine[],
    whose: (line: LedgerLine) => PersonView | undefined,
    opened: () => void,
  ) {
    this.panel = panel;
    this.lines = lines;
    this.whose = whose;
    this.opened = opened;
  }

  /** A world began or loaded: its first morning is not shown. */
  reset(): void {
    this.seen = undefined;
  }

  /** Each snapshot; a new yesterday at 1× with nothing open shows the page. */
  snapshot(yesterday: YesterdayView | undefined, slow: boolean): void {
    this.yesterday = yesterday;
    const key = yesterday ? `${yesterday.month} ${yesterday.day}` : '';
    if (this.seen === undefined) {
      this.seen = key;
      return;
    }
    if (key === this.seen) return;
    this.seen = key;
    if (!key || !slow || this.panel.kind !== undefined || !shownAtDawn()) return;
    this.show();
    this.opened();
  }

  show(): void {
    const y = this.yesterday;
    if (!y) {
      const none = 'Your first night in the valley. Nothing done yet.';
      this.panel.showView('dawn', 'Yesterday', [el('p', { class: 'empty' }, none), this.foot()]);
      return;
    }
    const of = (type: string) =>
      this.lines().filter(
        ({ type: t, clock: c }) =>
          t === type && c.day === y.day && c.monthName === y.month && c.year === y.year,
      );
    const rows = [
      figures('dawn-tally', [
        ['logs felled', y.felled],
        ['items carried to the store', y.hauled],
        ['berries picked', y.picked],
        ['food eaten', y.eaten],
      ]),
      el('h3', { class: 'seamed' }, 'In the store now'),
      store(y),
      ...this.section('What people talk of', of('tale.told').slice(-TALES).reverse()),
      ...this.section('Who declined what', of('work.declined')),
      this.foot(),
    ];
    this.panel.showView('dawn', 'Yesterday', rows, { sub: `${y.day} ${y.month}, Year ${y.year}` });
  }

  /** Lines of yesterday under their heading, each with a face; nothing when there are none. */
  private section(title: string, lines: readonly LedgerLine[]): HTMLElement[] {
    if (!lines.length) return [];
    const cord = el('div');
    cord.append(...lines.map((l) => sewnLine(l, this.whose(l))));
    return [el('h3', { class: 'seamed' }, title), cord];
  }

  private foot(): HTMLElement {
    const foot = el('div', { class: 'dawnfoot' });
    const carry = el('button', { type: 'button', class: 'wide solid' }, 'Carry on');
    carry.addEventListener('click', () => this.panel.close());
    const on = shownAtDawn();
    const toggle = el(
      'button',
      { type: 'button', class: 'link', 'data-testid': 'dawn-toggle' },
      on ? "Don't show this at dawn" : 'Show this at dawn',
    );
    toggle.addEventListener('click', () => {
      try {
        if (on) localStorage.setItem(KEY, 'off');
        else localStorage.removeItem(KEY);
      } catch {
        // storage blocked: nothing to remember
      }
      this.panel.close();
    });
    foot.append(carry, toggle);
    return foot;
  }
}

/** Big numbers, ember when there is something to tell, each beside what it counts. */
function figures(id: string, list: readonly (readonly [string, number])[]): HTMLElement {
  const box = el('dl', { class: 'tally', 'data-testid': id });
  for (const [words, n] of list) {
    const row = el('div', { class: n ? 'some' : '' });
    row.append(el('dt', {}, words), el('dd', {}, n.toLocaleString('en-GB')));
    box.append(row);
  }
  return box;
}

/** The food in the store and how long it lasts; with none left, why. */
function store(y: YesterdayView): HTMLElement {
  const box = figures('dawn-store', [
    ['food', y.food],
    [`${y.days === 1 ? 'day' : 'days'} for everyone at full plates`, y.days],
  ]);
  if (y.why) box.querySelector('dt')!.append(' ', whyButton(y.why));
  // A chain opens under the figures, not among them.
  const all = el('div', { 'data-chains': '' });
  all.append(box);
  return all;
}
