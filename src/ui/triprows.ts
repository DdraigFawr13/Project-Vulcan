// The Ledger's Trips tab (6W Slice 6, V-213): whether anyone is out, then each trip, newest first,
// under the face of whoever went (8U Slice 5). A trip unfolds to its lines; one under way starts
// open. A camp's or a find's line has a Show button that moves the camera there and picks nothing
// (V-041). Words from the worker (GAME-02).
import type { LedgerLine, PersonView, TripView, TripsView } from '../worker/index.ts';
import { el } from './dom.ts';
import { face } from './folkfigure.ts';

export interface TripDeps {
  lineRow(line: LedgerLine): HTMLElement;
  show(x: number, y: number): void;
  person(id: number): PersonView | undefined;
}

export class TripRows {
  /** What the player folded or unfolded, by the trip's first line, so a redraw keeps it. */
  private readonly folds = new Map<number, boolean>();
  private readonly deps: TripDeps;

  constructor(deps: TripDeps) {
    this.deps = deps;
  }

  /** Another world's trips: nothing folded yet. */
  reset(): void {
    this.folds.clear();
  }

  draw(view: TripsView): HTMLElement[] {
    const head = el('p', { class: 'tripsaid', 'data-testid': 'trips-head' }, view.head);
    if (!view.trips.length) return [head, el('p', { class: 'muted' }, 'No trip yet.')];
    return [head, ...view.trips.map((t) => this.trip(t))];
  }

  private trip(trip: TripView): HTMLElement {
    const box = el('div', { class: `trip${trip.found ? ' found' : ''}`, 'data-testid': 'trip' });
    const who = this.deps.person(trip.who);
    // A trip whose days are sealed has no lines left to unfold.
    const first = trip.lines[0]?.id;
    const name =
      first === undefined
        ? el('div', { class: 'tripname' })
        : el('button', { type: 'button', class: 'tripname' });
    const said = el('span', {}, el('b', {}, trip.title));
    if (trip.sub) said.append(el('small', {}, trip.sub));
    name.append(who ? face(who, 48) : el('i', { class: 'noface' }), said);
    box.append(name);
    if (first === undefined) return box;
    const lines = el('div', { class: 'triplines' });
    lines.append(...trip.lines.map((l) => this.line(l)));
    const fold = (open: boolean) => {
      lines.hidden = !open;
      name.setAttribute('aria-expanded', String(open));
    };
    fold(this.folds.get(first) ?? !!trip.out);
    name.addEventListener('click', () => {
      const open = !!lines.hidden;
      this.folds.set(first, open);
      fold(open);
    });
    box.append(lines);
    return box;
  }

  private line(line: TripView['lines'][number]): HTMLElement {
    const row = this.deps.lineRow(line);
    const at = line.at;
    if (!at) return row;
    const attrs = { type: 'button', class: 'show', 'data-testid': 'trip-show' };
    const b = el('button', attrs, 'Show');
    b.addEventListener('click', () => this.deps.show(at.x, at.y));
    row.lastElementChild!.append(' ', b);
    return row;
  }
}
