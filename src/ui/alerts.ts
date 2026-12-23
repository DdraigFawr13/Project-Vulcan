// The line of news under the band and the Alerts page it opens (P2.6; 8U Slice 3). The line is the
// newest notable line with its hour, "why?" and how many others are unread. Notable is the worker's
// word (content `events`), never worked out here (GAME-02). Show moves the camera to where it
// happened, never a person (V-015).
import type { LedgerLine } from '../worker/index.ts';
import { el } from './dom.ts';
import { pad, type Panel } from './panel.ts';

/** The Alerts page keeps this many newest alerts. */
const KEPT = 100;

export interface AlertDeps {
  panel: Panel;
  show(x: number, y: number, z: number): void;
  /** The page opened: no person is ringed. */
  opened(): void;
  /** Asks for a line's causes; the page opens them under it. */
  why(id: number): void;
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
  private list: LedgerLine[] = [];
  private unread = 0;
  private readonly deps: AlertDeps;

  constructor(deps: AlertDeps) {
    this.deps = deps;
    this.root.append(this.line, this.why);
    this.line.addEventListener('click', () => this.open());
    this.why.addEventListener('click', () => {
      const top = this.list[0]!;
      this.open();
      deps.why(top.id);
    });
  }

  /** A world began or loaded. */
  reset(): void {
    this.list = [];
    this.unread = 0;
    this.draw();
  }

  /** New ledger lines: the notable ones become alerts, unread unless the world just loaded. The page,
   * if open, takes them at its top and counts them read; what is on it stays put. */
  add(lines: readonly LedgerLine[], unread = true): void {
    const fresh = lines.filter((l) => l.notable).reverse();
    if (!fresh.length) return;
    const first = !this.list.length;
    this.list = [...fresh, ...this.list].slice(0, KEPT);
    if (this.deps.panel.kind === 'alerts') {
      if (first) this.open();
      else this.deps.panel.prepend(fresh.map((l) => this.row(l, true)));
    } else if (unread) this.unread += fresh.length;
    this.draw();
  }

  /** The Alerts page, newest first; those not read before on ember cloth. Reading
   * clears the count. */
  open(): void {
    const { panel } = this.deps;
    const [fresh, seen] = [this.list.slice(0, this.unread), this.list.slice(this.unread)];
    this.unread = 0;
    this.draw();
    const rows = [
      ...fresh.map((l) => this.row(l, true)),
      ...(fresh.length && seen.length ? [el('h3', { class: 'seen' }, 'Seen before')] : []),
      ...seen.map((l) => this.row(l)),
    ];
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

  private draw(): void {
    const top = this.list[0];
    this.root.hidden = !top;
    if (!top) return;
    const text = el('span', { class: 'txt' });
    const at = `${pad(top.clock.hour)}:${pad(top.clock.minute)}`;
    text.append(el('b', {}, at), ` ${top.text}`);
    const others = Math.min(this.unread - 1, 99);
    this.line.replaceChildren(text);
    this.why.hidden = !top.why;
    if (others > 0) this.line.append(el('span', { class: 'count' }, `${others} more`));
    this.line.setAttribute(
      'aria-label',
      `Alerts: ${top.text} (${at}${others > 0 ? `, ${others} others unread` : ''})`,
    );
  }
}
