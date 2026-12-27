// The line of news under the band and the Alerts page it opens (P2.6; 8U Slice 3). The line is the
// newest notable line with its hour, "why?" and how many others are unread; among the unread, a death
// or an attack comes first, then news of the one the player follows (8P Slice 6). Notable is the worker's
// word (content `events`), never worked out here (GAME-02). Show moves the camera to where it
// happened, never a person (V-015). A line older than `FRESH` gives way to anything newer and is not
// counted; with nothing newer the last one stays, saying its date.
import type { LedgerLine } from '../worker/index.ts';
import { el } from './dom.ts';
import { dayOf } from './ledgerlines.ts';
import { pad, type Panel } from './panel.ts';

/** The Alerts page keeps this many newest alerts. */
const KEPT = 100;
const DAY = 1440;
/** How long a line stays news, in ticks: three days (8P review: a death headed it for a season). */
export const FRESH = 3 * DAY;

export interface AlertDeps {
  panel: Panel;
  show(x: number, y: number, z: number): void;
  /** The page opened: no person is ringed. */
  opened(): void;
  /** Asks for a line's causes; the page opens them under it. */
  why(id: number): void;
  /** Whom the player follows, and whether their life waits to be read (8P Slice 6). */
  followed(): { id: number; name: string; over: boolean } | undefined;
  /** Opens the life that waits. */
  life(): void;
}

const about = (l: LedgerLine, id: number | undefined): boolean =>
  id !== undefined && (l.of === id || !!l.actors?.includes(id));

/** Which of `list`, newest first, the line of news shows (V-420 q2): of the unread, a death or an
 * attack, then news of the one followed, then the newest; with none unread, the newest. What a jump just
 * stopped for (`stop`) comes before a death older than it. Only what is `since` that tick or later is
 * news still; with none, the newest line stays. While their life waits to be read, their own last
 * line, if it is still held. */
export function topNews(
  list: readonly LedgerLine[],
  unread: ReadonlySet<number>,
  followed?: { id: number; over: boolean },
  stop = 0,
  since = 0,
): LedgerLine | undefined {
  const theirs = (l: LedgerLine) => about(l, followed?.id);
  if (followed?.over) return list.find(theirs);
  const news = list.filter((l) => unread.has(l.id) && (l.id === stop || l.tick >= since));
  // The end of a danger takes the lead from its own beginning (P8 Slice 10), never from a death.
  const old = new Set(news.flatMap((l) => l.ends ?? []));
  const dire = (l: LedgerLine) => l.dire && !old.has(l.id);
  const ahead = (l: LedgerLine) => l.id === stop || (dire(l) && l.id > stop);
  const end = (l: LedgerLine) => l.ends?.some((id) => unread.has(id));
  const led = news.find(ahead) ?? news.find(dire) ?? news.find(end);
  return led ?? news.find(theirs) ?? news[0] ?? list[0];
}

export class Alerts {
  /** The news under the band: the line, a button to the Alerts page, and its "why?" beside it. */
  readonly root = el('div', { class: 'news', hidden: '' });
  private readonly line = el('button', {
    type: 'button',
    class: 'alertplate',
    'data-testid': 'alert',
  });
  private readonly why = el(
    'button',
    { type: 'button', class: 'newswhy', 'data-testid': 'alert-why' },
    'why?',
  );
  /** Newest first. */
  private list: LedgerLine[] = [];
  private unread = new Set<number>();
  /** The line a jump stopped for, while play stands there. */
  private stop = 0;
  /** The tick play stands at. */
  private now = 0;
  private readonly deps: AlertDeps;

  constructor(deps: AlertDeps) {
    this.deps = deps;
    this.root.append(this.line, this.why);
    this.line.addEventListener('click', () => (deps.followed()?.over ? deps.life() : this.open()));
    this.why.addEventListener('click', () => {
      const top = this.top()!;
      this.open();
      deps.why(top.id);
    });
  }

  /** A world began or loaded. */
  reset(): void {
    this.list = [];
    this.unread.clear();
    this.stop = 0;
    this.now = 0;
    this.draw();
  }

  /** New ledger lines: the notable ones become alerts, unread unless the world just loaded. */
  add(lines: readonly LedgerLine[], unread = true): void {
    this.take(
      lines.filter((l) => l.notable),
      unread,
    );
  }

  /** A jump stopped for line `id`: it heads the news until play goes on (none). */
  stopped(id = 0): void {
    if (id === this.stop) return;
    this.stop = id;
    this.draw();
  }

  /** Play stands at `tick`: on a new day the news may be old, or need its date. */
  at(tick: number): void {
    const turned = Math.floor(tick / DAY) !== Math.floor(this.now / DAY);
    this.now = tick;
    if (turned) this.draw();
  }

  /** Quiet moments of the one followed, which join the alerts and stop nothing. */
  quiet(lines: readonly LedgerLine[]): void {
    // One already here comes again when it is theirs without naming them (a wife's death).
    this.list = this.list.map((had) => lines.find((l) => l.id === had.id) ?? had);
    this.take(lines, true);
  }

  /** The page, if open, takes them at its top and counts them read; what is on it stays put. */
  private take(lines: readonly LedgerLine[], unread: boolean): void {
    const fresh = lines.filter((l) => !this.list.some((had) => had.id === l.id)).reverse();
    if (!fresh.length) return;
    const first = !this.list.length;
    this.list = [...fresh, ...this.list].sort((a, b) => b.id - a.id).slice(0, KEPT);
    if (this.deps.panel.kind === 'alerts') {
      if (first) this.open();
      else this.deps.panel.prepend(fresh.map((l) => this.row(l, true)));
    } else if (unread) for (const l of fresh) this.unread.add(l.id);
    this.draw();
  }

  private top = () =>
    topNews(this.list, this.unread, this.deps.followed(), this.stop, this.now - FRESH);

  /** When `l` happened: its hour, with the day unless that is today. */
  private when(l: LedgerLine): string {
    const { hour, minute } = l.clock;
    const today = Math.floor(l.tick / DAY) === Math.floor(this.now / DAY);
    return `${today ? '' : `${dayOf(l, l.clock.year)}, `}${pad(hour)}:${pad(minute)}`;
  }

  /** The Alerts page, newest first; those not read before on ember cloth. News of the one followed
   * stands in a group at the top: all that is unread, or their last. Reading clears the count. */
  open(): void {
    const { panel } = this.deps;
    const isFresh = (l: LedgerLine) => this.unread.has(l.id);
    const whom = this.deps.followed();
    const own = this.list.filter((l) => about(l, whom?.id));
    const news = own.slice(0, Math.max(1, own.filter(isFresh).length));
    const others = this.list.filter((l) => !news.includes(l));
    const [fresh, seen] = [others.filter(isFresh), others.filter((l) => !isFresh(l))];
    const head = (text: string) => el('h3', { class: 'seen' }, text);
    const rows = [
      ...(news.length ? [head(`News of ${whom!.name}`)] : []),
      ...news.map((l) => this.row(l, isFresh(l))),
      ...(news.length && fresh.length ? [head('Everyone else')] : []),
      ...fresh.map((l) => this.row(l, true)),
      ...((news.length || fresh.length) && seen.length ? [head('Seen before')] : []),
      ...seen.map((l) => this.row(l)),
    ];
    this.unread.clear();
    this.draw();
    const none = el(
      'p',
      { class: 'muted' },
      'Nothing notable yet. Skip ahead stops on lines like these.',
    );
    panel.showView('alerts', 'Alerts', rows.length ? rows : [none]);
    this.deps.opened();
  }

  private row(line: LedgerLine, fresh = false): HTMLElement {
    const row = this.deps.panel.lineRow(line);
    row.classList.toggle('new', fresh);
    const at = line.where;
    if (!at) return row;
    // After the sentence, before "why?"; a school's mark may stand first.
    const said = [...row.lastElementChild!.childNodes].find((n) => n.nodeType === Node.TEXT_NODE);
    said?.after(` · ${at.words}`);
    const show = el(
      'button',
      { type: 'button', class: 'show', 'data-testid': 'alert-show' },
      'Show',
    );
    show.addEventListener('click', () => this.deps.show(at.x, at.y, at.z));
    row.append(show);
    return row;
  }

  /** Draws the line again: news came, or whom the player follows changed. */
  draw(): void {
    const top = this.top();
    const life = this.deps.followed();
    this.root.hidden = !top && !life?.over;
    this.why.hidden = !top?.why;
    // A life waits to be read: a tap opens it (V-420 q3).
    if (life?.over) {
      const said = top?.text ?? `${life.name} is gone.`;
      this.line.replaceChildren(el('span', { class: 'txt' }, said));
      this.line.append(el('span', { class: 'count' }, 'read their life'));
      this.line.setAttribute('aria-label', `${said} Read the life of ${life.name}`);
      return;
    }
    if (!top) return;
    const text = el('span', { class: 'txt' });
    const at = this.when(top);
    text.append(el('b', {}, at), ` ${top.text}`);
    const fresh = (l: LedgerLine) => this.unread.has(l.id) && l.tick >= this.now - FRESH;
    const others = this.list.filter((l) => l !== top && fresh(l)).length;
    this.line.replaceChildren(text);
    if (others > 0) this.line.append(el('span', { class: 'count' }, `${others} more`));
    this.line.setAttribute(
      'aria-label',
      `Alerts: ${top.text} (${at}${others > 0 ? `, ${others} others unread` : ''})`,
    );
  }
}
