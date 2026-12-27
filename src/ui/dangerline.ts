// The danger line (P8 Slice 10, V-440 q1 and q3): an ember patch under the weather while a danger
// lasts, the gravest first, and a brown "Over: ..." for one that ended, until it is opened. When the
// danger is off the view, a round patch at that edge of the map points to it; a tap moves the view,
// which never moves by itself. The words are the worker's (GAME-02); nothing here is a lever.
import type { DangerPage, DangersView } from '../worker/index.ts';
import { dangerSign } from './dangersigns.ts';
import { el } from './dom.ts';

/** Where a place off the view is pointed to from: screen px, and which way (radians, 0 east). */
export interface Edge {
  x: number;
  y: number;
  turn: number;
}

export interface DangerActions {
  /** Opens a danger's page; 0 for the list of them all. */
  danger(id: number): void;
  /** Moves the view to a surface tile. */
  look(x: number, y: number): void;
  /** Where to point from when a surface tile is off the view; undefined when it is in it. */
  edge(x: number, y: number): Edge | undefined;
}

type Line = DangersView['now'][number];

/** The words after what it is, longest first: too long, the line drops the place, then the days. */
export const tails = ({ where, when }: Pick<Line, 'where' | 'when'>): string[] => {
  const days = when && ` · ${when}`;
  return [...new Set([`${where && ` ${where}`}${days}`, days, ''])];
};

/** The danger the line names: the gravest that has not shrunk to a "!", else the gravest. */
export const named = (now: readonly Line[]): Line | undefined =>
  now.find((d) => !d.small) ?? now[0];

/** The dangers over that the player has not opened, of those that ended while they played. */
export const unread = (
  { over }: DangersView,
  since: number,
  opened: ReadonlySet<number>,
): DangersView['over'] => over.filter((o) => o.at > since && !opened.has(o.id));

/** What the line shows. Its foes move each minute: a patch drawn again for that would slip from
 * under a thumb. */
export const keyOf = (top: Line | undefined, count: number, over: DangersView['over']): string =>
  JSON.stringify([top && { ...top, at: undefined }, count, over]);

export class DangerLine {
  /** In the bar, under the weather. */
  readonly root = el('div', { class: 'dangers', hidden: '' });
  /** On the map. */
  readonly edge = el('button', {
    type: 'button',
    class: 'dangeredge',
    'data-testid': 'danger-edge',
    hidden: '',
  });
  /** Its arrowhead, turned toward the place. */
  private readonly head = el('span', { class: 'edgehead' });
  private at: { x: number; y: number } | undefined;
  /** The tick play began at: what was over by then is no news. */
  private since: number | undefined;
  private readonly opened = new Set<number>();
  private key = '';
  private readonly actions: DangerActions;

  constructor(actions: DangerActions) {
    this.actions = actions;
    this.edge.addEventListener('click', () => this.at && actions.look(this.at.x, this.at.y));
    // Words are fitted to the width and the face they are drawn in.
    const again = () => void (this.key = '');
    new ResizeObserver(again).observe(this.root);
    void document.fonts.ready.then(again);
  }

  /** A world began or loaded. */
  reset(): void {
    this.since = undefined;
    this.opened.clear();
  }

  /** A page is shown: that of a danger over is read (0: the list, which tells every end). */
  read(page: DangerPage | undefined): void {
    if (page && (page.over || !page.id)) this.opened.add(page.id);
  }

  /** The snapshot's dangers at `tick`, with level `z` on screen. */
  show(view: DangersView, tick: number, z: number): void {
    this.since ??= tick;
    if (this.opened.delete(0)) for (const o of view.over) this.opened.add(o.id);
    const top = named(view.now);
    const over = unread(view, this.since, this.opened);
    this.point(z === 0 ? top : undefined);
    const key = keyOf(top, view.now.length, over);
    if (key === this.key) return;
    this.key = key;
    this.root.hidden = !top && !over.length;
    this.root.replaceChildren();
    if (top) this.draw(top, view.now.length - 1);
    if (over.length) this.drawOver(over);
  }

  private patch(id: number, says: string, attrs: Record<string, string>): HTMLElement {
    const b = el('button', { type: 'button', 'aria-label': says, ...attrs });
    b.addEventListener('click', () => this.actions.danger(id));
    this.root.append(b);
    return b;
  }

  private draw(top: Line, others: number): void {
    const more = others ? ` · +${others}` : '';
    const says = `${top.what}${tails(top)[0]}${others ? `, and ${others} more` : ''}`;
    const attrs = { class: 'danger', 'data-testid': 'danger', 'data-kind': top.kind };
    const b = this.patch(top.id, says, attrs);
    b.append(el('i', {}, '!'));
    b.classList.toggle('small', !!top.small);
    if (top.small) return;
    const words = el('span', {});
    b.append(words);
    for (const tail of tails(top)) {
      words.replaceChildren(el('b', {}, top.what), `${tail}${more}`);
      if (words.scrollWidth <= words.clientWidth) return;
    }
  }

  private drawOver([last, ...rest]: DangersView['over']): void {
    const says = `Over: ${last!.words}${rest.length ? ` · +${rest.length}` : ''}`;
    const b = this.patch(last!.id, says, { class: 'danger past', 'data-testid': 'danger-over' });
    b.append(el('span', {}, says));
  }

  /** The patch at the map's edge, when the danger is off the view. */
  private point(top: Line | undefined): void {
    this.at = top?.at;
    const edge = this.at && this.actions.edge(this.at.x, this.at.y);
    this.edge.hidden = !edge;
    if (!edge || !top) return;
    this.edge.style.left = `${edge.x}px`;
    this.edge.style.top = `${edge.y}px`;
    this.head.style.rotate = `${edge.turn}rad`;
    this.edge.setAttribute('aria-label', `Show on the map: ${top.what}`);
    if (this.edge.dataset['kind'] === top.kind) return;
    this.edge.dataset['kind'] = top.kind;
    this.edge.replaceChildren(dangerSign(top.kind), this.head);
  }
}
