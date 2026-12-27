// A danger's page and the list of them (P8 Slice 10, V-440): one shape for every kind. What it is
// doing or what came of it, then what we can do or what might have helped, each row a tap to a
// lever that exists, then its lines. Every word is the worker's (GAME-02).
import type { DangerPage, DangerTap, FromWorker, LedgerLine, ToWorker } from '../worker/index.ts';
import { el } from './dom.ts';
import type { Panel } from './panel.ts';
import { reeveRows } from './reevesheet.ts';

export interface DangerDeps {
  panel: Panel;
  send(message: ToWorker): void;
  /** Moves the view to a surface tile and marks it. */
  show(x: number, y: number, z: number): void;
  /** A page opened: no person ringed. */
  opened(): void;
  law(id: string): void;
  build(): void;
  command(kind: string, data: Record<string, string | number>): void;
}

export type DangerMessage = Extract<FromWorker, { type: 'dangerPage' }>;

/** An open page asks for itself again at most this often (ms). */
const EVERY = 400;

export class DangerSheet {
  /** The page open: its id and what it shows. */
  private open: { id: number; key: string } | undefined;
  private asked = false;
  /** Where it is now, for Show. */
  private at: DangerPage['at'];
  private last = 0;
  private readonly deps: DangerDeps;

  constructor(deps: DangerDeps) {
    this.deps = deps;
  }

  /** Draws a page asked for, or a fresh copy of the one open; gives back what is now shown. The
   * copy of a danger that left no trace is the list of them all. */
  show({ page, again }: DangerMessage): DangerPage | undefined {
    const { panel } = this.deps;
    const fresh = again !== undefined;
    if (fresh) this.asked = false;
    // A fresh copy of a page that was closed, or left for another, meanwhile.
    if (fresh && (panel.kind !== 'danger' || this.open?.id !== again)) return undefined;
    // Its foes move each minute: the rows are not drawn again for that.
    this.at = page.at;
    const key = JSON.stringify({ ...page, at: !!page.at });
    if (fresh && this.open?.key === key) return page;
    this.open = { id: page.id, key };
    const draw = () =>
      panel.showView('danger', page.title, this.rows(page), {
        sub: page.who,
        beside: this.finder(page),
        same: page.id,
      });
    if (fresh) panel.redraw(draw);
    else {
      draw();
      this.deps.opened();
    }
    return page;
  }

  /** While it is open the page follows play, one ask in flight. */
  snapshot(): void {
    const now = performance.now();
    if (this.deps.panel.kind !== 'danger' || !this.open || this.asked) return;
    if (now - this.last < EVERY) return;
    [this.asked, this.last] = [true, now];
    this.deps.send({ type: 'danger', id: this.open.id, again: true });
  }

  private finder({ at }: DangerPage): HTMLElement[] {
    if (!at) return [];
    const attrs = { type: 'button', class: 'pin', 'data-testid': 'danger-show' };
    const b = el('button', attrs, 'Show');
    b.addEventListener('click', () => this.at && this.deps.show(this.at.x, this.at.y, 0));
    return [b];
  }

  private rows(page: DangerPage): HTMLElement[] {
    const line = (l: LedgerLine) => this.deps.panel.lineRow(l);
    const lever = (r: DangerPage['can'][number]) => this.lever(r);
    const head = (text: string) => el('h3', { class: 'canhead' }, text);
    return [
      ...reeveRows({ ...page, lines: [] }, line),
      head(page.head),
      ...page.can.map(lever),
      ...(page.none ? [el('p', { class: 'cannone' }, page.none)] : []),
      ...(page.also ? [head('Also now'), ...page.also.map(lever)] : []),
      ...(page.lines.length ? [head('In the ledger'), ...page.lines.map(line)] : []),
    ];
  }

  private lever({ name, now, text, tap }: DangerPage['can'][number]): HTMLElement {
    const attrs = { class: 'can', 'data-testid': 'danger-can' };
    const row = tap ? el('button', { type: 'button', ...attrs }) : el('div', attrs);
    const words = el('span', {});
    if (now) words.append(el('em', {}, `${now}.`), ' ');
    words.append(text);
    row.append(el('b', {}, name), words);
    if (!tap) return row;
    row.append(el('strong', { 'aria-hidden': 'true' }, '›'));
    row.addEventListener('click', () => this.go(tap));
    return row;
  }

  private go(tap: DangerTap): void {
    if ('law' in tap) this.deps.law(tap.law);
    else if ('build' in tap) this.deps.build();
    else if ('danger' in tap) this.deps.send({ type: 'danger', id: tap.danger });
    else this.deps.command(tap.command, tap.data);
  }
}
