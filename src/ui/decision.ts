// The decision card (Phase 8P Slice 2, V-390, approved as drawn): cloth in the stop card's place
// while play is paused on an open card. A kicker, the title, what is known, then a full-width
// patch per choice with its name and one italic line of likely cost. A choice is held here
// until time runs again (Think again undoes it); then the page sends `chooseCard` and the plate's
// lever, a command the game already has, naming the card. ✕, or opening a page, folds the card to one
// line in the bar that opens it again, its choice kept (V-406); running time without a choice is Say
// nothing. Its "why?" opens the reasons on the card. Shows what the worker says; decides nothing
// (GAME-02).
import type { CardView } from '../worker/index.ts';
import { el } from './dom.ts';

export interface DecisionActions {
  /** Sends a game command on the next tick. */
  command(kind: string, data: Record<string, string | number>): void;
  /** Time runs again: Jump on where a jump stopped, else play at the last speed. */
  goOn(): void;
  /** Asks for the causes of a line; the answer comes to `causes`. */
  why(id: number): void;
  /** The player folded the card to its line, or opened it again. */
  folded(folded: boolean): void;
}

type Plate = CardView['plates'][number];

export class DecisionCard {
  readonly root = el('div', { class: 'tray decision', 'data-testid': 'decision', hidden: '' });
  private card: CardView | undefined;
  /** The plate chosen and not yet sent; undefined while the card still asks. */
  private chosen: Plate | undefined;
  /** Cards already answered here, until the worker stops sending them. */
  private readonly answered = new Set<number>();
  /** The card folded to its line in the bar; another card comes up open. */
  private foldedId = -1;
  /** "why?" was tapped and its answer is awaited; then the chain it opened. */
  private asked = false;
  private chain: HTMLElement | undefined;
  private readonly actions: DecisionActions;

  constructor(actions: DecisionActions) {
    this.actions = actions;
  }

  /** The snapshot's card, and whether play is paused (the card shows only then). */
  show(card: CardView | undefined, paused: boolean): void {
    if (card && this.answered.has(card.id)) card = undefined;
    if (card?.id !== this.card?.id) this.forget();
    const changed = JSON.stringify(card) !== JSON.stringify(this.card);
    this.card = card;
    this.root.hidden = !card || !paused;
    if (changed && card) this.draw();
  }

  /** A world began or loaded: nothing answered yet. */
  reset(): void {
    this.answered.clear();
    this.foldedId = -1;
    this.card = undefined;
    this.forget();
    this.root.hidden = true;
  }

  private forget(): void {
    this.chosen = undefined;
    this.asked = false;
    this.chain = undefined;
  }

  /** Whether the card is up, not folded. */
  get open(): boolean {
    return !this.root.hidden && !this.isFolded;
  }

  private get isFolded(): boolean {
    return this.card?.id === this.foldedId;
  }

  /** Folds the card to its line, out of the way of the page or map under it, or opens it again. */
  fold(on = true): void {
    if (!this.card || this.root.hidden || on === this.isFolded) return;
    this.foldedId = on ? this.card.id : -1;
    this.draw();
  }

  /** The causes of line `id` came: shown on the card if its "why?" asked for them. */
  causes(id: number, chain: () => HTMLElement): void {
    if (!this.asked || id !== this.card?.line) return;
    this.asked = false;
    this.chain = chain();
    this.draw();
  }

  /** Time is about to run: the choice, or Say nothing, goes to the game. */
  commit(): void {
    const card = this.card;
    // Only a card the player saw, open or folded (a card raised while play ran on, with Decisions
    // set to Slow or Note, is left to lapse).
    if (!card || this.answered.has(card.id) || this.root.hidden) return;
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

  /** The folded card: what waits, and what happens if time runs first. */
  private line(card: CardView): HTMLButtonElement {
    const p = this.chosen;
    const b = el('button', { type: 'button', class: 'cardfold', 'data-testid': 'card-open' });
    b.append(
      el('b', {}, p ? `You decided: ${p.name}` : `Still to decide: ${card.title}`),
      el(
        'small',
        {},
        p ? 'Tap to think again.' : 'Tap to choose. If time runs on, you say nothing.',
      ),
    );
    b.addEventListener('click', () => {
      this.fold(false);
      this.actions.folded(false);
    });
    return b;
  }

  private draw(): void {
    const card = this.card!;
    this.root.classList.toggle('folded', this.isFolded);
    if (this.isFolded) return this.root.replaceChildren(this.line(card));
    const p = this.chosen;
    const close = el(
      'button',
      { type: 'button', class: 'cardclose', 'aria-label': 'Put aside: decide later' },
      '✕',
    );
    close.addEventListener('click', () => {
      this.fold();
      this.actions.folded(true);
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
    const why = el(
      'button',
      { type: 'button', class: 'why', 'aria-expanded': String(!!this.chain) },
      'why?',
    );
    why.addEventListener('click', () => {
      this.asked = !this.chain;
      if (this.asked) return this.actions.why(card.line);
      this.chain = undefined;
      this.draw();
    });
    known.append(why);
    this.root.replaceChildren(
      head,
      el('h2', { 'data-testid': 'card-title' }, card.title),
      known,
      ...(this.chain ? [this.chain] : []),
      ...card.plates.map((x) => this.plate(x)),
    );
  }
}
