// The decision card (Phase 8P Slice 2, V-390, approved as drawn): paper in the stop card's place
// while play is paused on an open card. A kicker, the title, what is known, then a full-width
// iron plate per choice with its name and one italic line of likely cost. A choice is held here
// until time runs again (Think again undoes it); then the page sends `chooseCard` and the plate's
// lever, a command the game already has, naming the card. Closing the card, or running time without a choice, is
// Say nothing. Shows what the worker says; decides nothing (GAME-02).
import type { CardView } from '../worker/index.ts';
import { el } from './dom.ts';

export interface DecisionActions {
  /** Sends a game command on the next tick. */
  command(kind: string, data: Record<string, string | number>): void;
  /** Time runs again: Jump on where a jump stopped, else play at the last speed. */
  goOn(): void;
  /** Opens "why?" for a line. */
  why(id: number): void;
  /** The card was closed with ✕ (Say nothing, sent when time runs). */
  closed(): void;
}

type Plate = CardView['plates'][number];

export class DecisionCard {
  readonly root = el('div', { class: 'tray decision', 'data-testid': 'decision', hidden: '' });
  private card: CardView | undefined;
  /** The plate chosen and not yet sent; undefined while the card still asks. */
  private chosen: Plate | undefined;
  /** Cards already answered here, until the worker stops sending them. */
  private readonly answered = new Set<number>();
  /** The card closed with ✕: it stays closed until time runs (and its Say nothing is sent). */
  private closedId = -1;
  private readonly actions: DecisionActions;

  constructor(actions: DecisionActions) {
    this.actions = actions;
  }

  /** The snapshot's card, and whether play is paused (the card shows only then). */
  show(card: CardView | undefined, paused: boolean): void {
    if (card && this.answered.has(card.id)) card = undefined;
    if (card?.id !== this.card?.id) this.chosen = undefined;
    const changed = JSON.stringify(card) !== JSON.stringify(this.card);
    this.card = card;
    this.root.hidden = !card || !paused || card.id === this.closedId;
    if (changed && card) this.draw();
  }

  /** A world began or loaded: nothing answered yet. */
  reset(): void {
    this.answered.clear();
    this.closedId = -1;
    this.card = undefined;
    this.chosen = undefined;
    this.root.hidden = true;
  }

  /** Whether the card is up. */
  get open(): boolean {
    return !this.root.hidden;
  }

  /** Time is about to run: the choice, or Say nothing, goes to the game. */
  commit(): void {
    const card = this.card;
    // Only a card the player saw: one shown, or closed with ✕ (a card raised while play ran on,
    // with Decisions set to Slow or Note, is left to lapse).
    if (!card || this.answered.has(card.id)) return;
    if (!this.open && this.closedId !== card.id) return;
    const plate = this.chosen ?? card.plates.find((p) => !p.command);
    this.answered.add(card.id);
    this.root.hidden = true;
    if (!plate) return;
    // The choice first, then its lever naming the card, so what the lever changes cites the
    // choice (Slice 3, V-395).
    this.actions.command('chooseCard', { card: card.id, plate: plate.id });
    if (plate.command)
      this.actions.command(plate.command.kind, { ...plate.command.data, card: card.id });
  }

  private plate(p: Plate): HTMLButtonElement {
    const b = el('button', { type: 'button', class: 'cardplate', 'data-testid': `plate-${p.id}` });
    b.append(el('b', {}, p.name), el('small', {}, p.cost));
    b.addEventListener('click', () => {
      this.chosen = p;
      this.draw();
    });
    return b;
  }

  private draw(): void {
    const card = this.card!;
    const p = this.chosen;
    const close = el(
      'button',
      { type: 'button', class: 'cardclose', 'aria-label': 'Close: say nothing' },
      '✕',
    );
    close.addEventListener('click', () => {
      this.chosen = card.plates.find((x) => !x.command);
      this.closedId = card.id;
      this.root.hidden = true;
      this.actions.closed();
    });
    const head = el('div', { class: 'cardhead' });
    head.append(el('div', { class: 'kicker' }, p ? 'You decided' : card.kicker), close);
    if (p) {
      const back = el('button', { type: 'button', 'data-testid': 'card-back' }, 'Think again');
      back.addEventListener('click', () => {
        this.chosen = undefined;
        this.draw();
      });
      const on = el('button', { type: 'button', class: 'go', 'data-testid': 'card-on' }, 'Go on');
      on.addEventListener('click', () => this.actions.goOn());
      const acts = el('div', { class: 'jumps' });
      acts.append(back, on);
      this.root.replaceChildren(head, el('h2', {}, p.name), el('p', {}, p.cost), acts);
      return;
    }
    const known = el('p', {}, card.body ? `${card.body} ` : '');
    const why = el('button', { type: 'button', class: 'why' }, 'why?');
    why.addEventListener('click', () => this.actions.why(card.line));
    known.append(why);
    this.root.replaceChildren(
      head,
      el('h2', { 'data-testid': 'card-title' }, card.title),
      known,
      ...card.plates.map((x) => this.plate(x)),
    );
  }
}
