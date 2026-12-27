// The decision card (Phase 8P Slice 2, V-390, approved as drawn): cloth in the stop card's place
// while play is paused on an open card. The face of whoever it is about (ringed on the map above),
// a kicker, the title, what is known, then a full-width dyed strip per choice with its sewn
// picture, its name and its likely cost (8U Slice 6). A choice is held here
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
  /** Finds the person a card is about on the map, clear of the `below` px it covers, and rings them;
   * undefined takes the ring off. */
  about(id: number | undefined, below?: number): void;
  /** Their face, with the marks it wears in the band. */
  face(id: number): HTMLElement | undefined;
  /** Their whole figure, for the plate of what they ask. */
  stand(id: number): HTMLElement | undefined;
  /** The player folded the card to its line, or opened it again. */
  folded(folded: boolean): void;
}

type Plate = CardView['plates'][number];

/** The dyes of the choices, in order; Say nothing is always the blue. */
const DYES = [7, 2, 4, 6] as const;
const NOTHING = 3;

/** The sewn picture of a choice: the good it stocks, or what its lever is. */
function pictureOf({ command }: Plate): string {
  if (!command) return 'choice-none';
  const { kind, data } = command;
  if (kind === 'setStock') return `good-${data['good'] as string}`;
  if (kind === 'setLaw') return data['law'] === 'sickness' ? 'choice-bed' : 'choice-law';
  if (kind === 'letStand') return 'choice-law';
  if (kind === 'setBuild' || kind === 'setCaves') return 'choice-build';
  if (kind === 'cairnGraves') return 'choice-build';
  // To a dragon (P8 Slice 9): food on the grass, or a price on its head.
  if (kind === 'layPrice') return 'good-food';
  if (kind === 'setPrice') return 'good-spears';
  return kind === 'hearSecret' || kind === 'ringBell' ? 'bell' : 'choice-ask';
}

function patchOf(picture: string, dye?: string): HTMLElement {
  const patch = el('span', { class: 'choicepic', 'aria-hidden': 'true' });
  patch.style.setProperty('--picture', `url('/art/ui/${picture}.png')`);
  if (dye) patch.style.setProperty('--dye', dye);
  return patch;
}

/** The dragon's own face, for its card. */
function beastFace(): HTMLElement {
  const face = patchOf('dragon');
  face.classList.add('beastface');
  return face;
}

/** The founding promise's card (8P Slice 5): its choice is an order of its own, not a card's answer. */
const promises = (card: CardView): boolean => card.kind === 'promise';

/** The choice `chosen` as `card` offers it now, or none: gone from the card, or its lever was moved by
 * hand since it was made, so the later order stands and the card asks again. */
export function keptChoice(
  card: CardView | undefined,
  chosen: Plate | undefined,
): Plate | undefined {
  const now = card?.plates.find((p) => p.id === chosen?.id);
  return now && now.at === chosen!.at ? now : undefined;
}

/** Whether a card waits behind the one just answered. Until a snapshot shows it (or shows none),
 * time does not run, but only for `PATIENCE` snapshots, so it can never be held for good. */
const PATIENCE = 10;
export class Behind {
  private left = 0;
  get waits(): boolean {
    return this.left > 0;
  }
  answered(card: { more?: boolean }): void {
    this.left = card.more ? PATIENCE : 0;
  }
  /** A snapshot came: `stale` while it still sends the card answered. */
  seen(stale: boolean): void {
    this.left = stale ? Math.max(0, this.left - 1) : 0;
  }
}

export class DecisionCard {
  readonly root = el('div', { class: 'tray decision', 'data-testid': 'decision', hidden: '' });
  private card: CardView | undefined;
  /** The plate chosen and not yet sent; undefined while the card still asks. */
  private chosen: Plate | undefined;
  /** Cards already answered here, until the worker stops sending them. */
  private readonly answered = new Set<number>();
  private readonly behind = new Behind();
  /** The card folded to its line in the bar; another card comes up open. */
  private foldedId = -1;
  /** "why?" was tapped and its answer is awaited; then the chain it opened. */
  private asked = false;
  /** The person ringed on the map for this card. */
  private pointed: number | undefined;
  private chain: HTMLElement | undefined;
  private readonly actions: DecisionActions;

  constructor(actions: DecisionActions) {
    this.actions = actions;
  }

  /** The snapshot's card, and whether play is paused (the card shows only then). One that comes up
   * as a page opens by itself (`under`, a recap) comes up as its line, in sight over that page. */
  show(card: CardView | undefined, paused: boolean, under = false): void {
    this.behind.seen(!!card && this.answered.has(card.id));
    if (card && this.answered.has(card.id)) card = undefined;
    if (card?.id !== this.card?.id) this.forget();
    const folds = under && paused && this.foldsUnder(card);
    const changed = folds || JSON.stringify(card) !== JSON.stringify(this.card);
    this.card = card;
    // The choice made keeps up with its card: its words, and whether it breaks the promise now.
    this.chosen = keptChoice(card, this.chosen);
    const was = this.open;
    this.root.hidden = !card || !paused;
    if (changed && card) this.draw();
    if (this.open !== was || (changed && this.open)) this.point();
  }

  /** Folds a card about to come up; whether it was not folded before. */
  private foldsUnder(card: CardView | undefined): boolean {
    if (!card || !this.root.hidden || card.id === this.foldedId) return false;
    this.foldedId = card.id;
    return true;
  }

  /** A world began or loaded: nothing answered yet. */
  reset(): void {
    this.answered.clear();
    this.behind.seen(false);
    this.foldedId = -1;
    this.card = undefined;
    this.forget();
    this.root.hidden = true;
    this.point();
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
    this.point();
  }

  /** The person it is about, found and ringed on the map over the card while it is open. */
  private point(): void {
    const id = this.open ? this.card?.about : undefined;
    if (id === this.pointed) return;
    this.pointed = id;
    const box = this.root.getBoundingClientRect();
    const spans = box.width > innerWidth * 0.8;
    this.actions.about(id, spans ? innerHeight - box.top : 0);
  }

  /** The causes of line `id` came: shown on the card if its "why?" asked for them. */
  causes(id: number, chain: () => HTMLElement): void {
    if (!this.asked || id !== this.card?.line) return;
    this.asked = false;
    this.chain = chain();
    this.draw();
  }

  /** Time is about to run: the choice, or Say nothing, goes to the game. True when another card is
   * open behind it: time waits for that one too. */
  commit(): boolean {
    const card = this.card;
    // Only a card the player saw, open or folded (a card raised while play ran on, with Decisions
    // set to Slow or Note, is left to lapse).
    if (!card || this.answered.has(card.id) || this.root.hidden) return this.behind.waits;
    const plate = this.chosen ?? card.plates.find((p) => !p.command);
    this.answered.add(card.id);
    this.root.hidden = true;
    this.point();
    if (!plate) return false;
    this.behind.answered(card);
    // The choice first, then its lever naming the card, so what the lever changes cites the
    // choice (Slice 3, V-395).
    const own = promises(card);
    if (!own) this.actions.command('chooseCard', { card: card.id, plate: plate.id });
    if (plate.command)
      this.actions.command(plate.command.kind, {
        ...plate.command.data,
        ...(!own && { card: card.id }),
      });
    // Passed over, the promise is not asked again after a save either.
    else if (own) this.actions.command('passPromise', {});
    return this.behind.waits;
  }

  private dye(p: Plate): string {
    // By id: a newer snapshot's card has the same plates as new objects.
    const at = this.card!.plates.findIndex((other) => other.id === p.id);
    return `var(--dye-${p.command ? DYES[at % DYES.length]! : NOTHING})`;
  }

  /** By the title: the choice made on its own dye, else the face of whoever the card is about, else
   * the bell that calls the colony. */
  private badge({ about, kind }: CardView, chosen: Plate | undefined): HTMLElement {
    if (chosen) return this.picture(chosen, this.dye(chosen));
    if (kind === 'dragon') return beastFace();
    const face = about && this.actions.face(about);
    return face || patchOf('bell', `var(--dye-${NOTHING})`);
  }

  /** A choice's picture: the founder who asks for it, else its lever's patch. */
  private picture(p: Plate, dye?: string): HTMLElement {
    const stands = p.person && this.actions.stand(p.person);
    return stands || patchOf(pictureOf(p), dye);
  }

  private plate(p: Plate): HTMLButtonElement {
    const b = el('button', { type: 'button', class: 'cardplate', 'data-testid': `plate-${p.id}` });
    b.style.setProperty('--dye', this.dye(p));
    const words = el('span', { class: 'choicewords' });
    words.append(el('b', {}, p.name), el('small', {}, p.cost));
    b.append(this.picture(p), words);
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
        p
          ? 'Tap to think again.'
          : `Tap to choose. If time runs on, you ${promises(card) ? 'promise' : 'say'} nothing.`,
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
    const title = p ? el('h2', {}, p.name) : el('h2', { 'data-testid': 'card-title' }, card.title);
    const names = el('div', { class: 'cardnames' });
    names.append(el('div', { class: 'kicker' }, p ? 'You decided' : card.kicker), title);
    const head = el('div', { class: 'cardhead' });
    head.append(this.badge(card, p), names, close);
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
      const warn = p.warn ? [el('p', { class: 'cost warn', role: 'alert' }, p.warn)] : [];
      this.root.replaceChildren(head, el('p', { class: 'cost' }, p.cost), ...warn, acts);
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
      known,
      ...(this.chain ? [this.chain] : []),
      ...card.plates.map((x) => this.plate(x)),
    );
  }
}
