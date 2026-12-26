// The player's clock in the bar (Phase 6T, V-191): ❚❚, the speed ("3×") with its list of
// six speeds, » with the Jump ahead tray (Next event, a month, a season, a year, each naming where
// it lands) and, while a jump runs, the jump line: where it lands, a progress bar and Stop. A jump
// that stops early on a Pause line leaves a card with that line, Jump on and Stay here (6T fix A).
// Shows what the worker says (landings, progress, how a jump ended); decides nothing (GAME-02).
import {
  SPEEDS,
  type CardView,
  type JumpEndView,
  type JumpSpan,
  type JumpView,
  type LedgerLine,
  type LandingsView,
  type Speed,
} from '../worker/index.ts';
import { DecisionCard, type DecisionActions } from './decision.ts';
import { el } from './dom.ts';
import type { PanelKind } from './panel.ts';

export interface TimeActions extends Pick<
  DecisionActions,
  'command' | 'why' | 'about' | 'face' | 'stand'
> {
  setSpeed(speed: Speed): void;
  jump(span: JumpSpan): void;
  /** The tray's "Change what stops play". */
  stops(): void;
  /** The speed list or the tray opened: the map's lists fold. */
  opened(): void;
  /** Whether a recap is on the screen. */
  recapUp(): boolean;
  /** The Alerts page. */
  alerts(): void;
  /** Stay here, on the card of a jump that stopped early. */
  stay(): void;
}

const SPANS: readonly [JumpSpan, string][] = [
  ['next', 'Next event'],
  ['month', 'A month'],
  ['season', 'A season'],
  ['year', 'A year'],
];

/** Where a page lies over the news (cloth-main.css): elsewhere the news line says it. */
const COVERS = '(max-width: 640px), (max-width: 999px) and (max-height: 560px)';
/** Pages that say themselves what just happened. */
const TELLS: ReadonlySet<PanelKind> = new Set(['alerts', 'recap']);

/** "a, b or c". */
const listed = (words: readonly string[]): string =>
  words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} or ${words.at(-1)!}`;

const plate = (attrs: Record<string, string>, text: string): HTMLButtonElement =>
  el('button', { type: 'button', ...attrs }, text);

/** A jump or a speed the player asked for. */
type Held = { span: JumpSpan } | { speed: Exclude<Speed, 0> };

export class TimeBar {
  /** ❚❚, the speed and », round, for the bar. */
  readonly group = el('div', { class: 'speeds', role: 'group', 'aria-label': 'Speed' });
  /** The Jump ahead tray, under the bar. */
  readonly tray = el('div', { class: 'tray', 'data-testid': 'jump-tray', hidden: '' });
  /** After a jump stopped early on a Pause line: the line, Jump on and Stay here, under the bar. */
  readonly card = el('div', { class: 'tray stopcard', 'data-testid': 'jump-stopped', hidden: '' });
  /** The decision card (8P Slice 2), in the stop card's place while play is paused on one. */
  readonly decision: DecisionCard;
  private readonly cardLine = el('p', { class: 'stopline' });
  private readonly cardTo = el('small');
  /** The span Jump on sets out on again: it lands where the stopped jump was going. */
  private again: JumpSpan = 'next';
  /** A jump stopped early and its card has not been answered (it may sit under a decision card). */
  private stopped = false;
  /** The line whose "why?" was tapped on the stop card, until its answer comes. */
  private asked: number | undefined;
  /** Shown only while a jump runs, in place of the alert line. */
  readonly line = el('div', { class: 'jumpline', 'data-testid': 'jump-line', hidden: '' });
  /** With a page up: what a jump just stopped for, in the jump line's place, with a door to Alerts. */
  readonly told = el('div', { class: 'jumpline told', 'data-testid': 'jump-told', hidden: '' });
  private readonly toldText = el('span', { class: 'words' });
  /** The page over the map, if any. */
  private page: PanelKind | undefined;
  private readonly pause = plate({ 'aria-label': 'Pause', 'data-testid': 'speed-0' }, '❚❚');
  private readonly plate = plate(
    { class: 'speedplate', 'aria-expanded': 'false', 'data-testid': 'speed-plate' },
    '1×',
  );
  private readonly list = el('div', { class: 'speedlist', 'data-testid': 'speed-list' });
  private readonly items = new Map<Speed, HTMLButtonElement>();
  private readonly open = plate(
    {
      'aria-label': 'Jump ahead',
      'aria-expanded': 'false',
      'aria-pressed': 'false',
      'data-testid': 'jump-open',
    },
    '»',
  );
  private readonly lands = new Map<JumpSpan, HTMLElement>();
  private readonly note = el('span');
  private readonly to = el('b', { class: 'to' });
  /** The season or year it lands in, by the bar. */
  private readonly into = el('span', { class: 'into' });
  private readonly track = el('span', { class: 'track' });
  private readonly fill = el('span', { class: 'fill' });
  /** The speed the plate names: the running one, or the last one while paused. */
  private shown: Exclude<Speed, 0> = 1;
  /** What the player asked for that a second card held up: its Go on takes it up again. */
  private held: Held | undefined;
  private readonly actions: TimeActions;

  constructor(actions: TimeActions) {
    this.actions = actions;
    const goOn = () => this.goOn();
    this.decision = new DecisionCard({ ...actions, goOn, folded: (f) => this.uncover(f) });
    // Lit, it starts time again (blind playtest, item 8), as Space does.
    this.pause.addEventListener('click', () => {
      const lit = this.pause.getAttribute('aria-pressed') === 'true';
      actions.setSpeed(lit ? this.shown : 0);
    });
    this.plate.addEventListener('click', () => this.fold(this.list.hidden ? 'list' : undefined));
    this.open.addEventListener('click', () => this.fold(this.tray.hidden ? 'tray' : undefined));
    for (const speed of SPEEDS) {
      const b = plate(
        {
          'aria-label': `Speed ${speed}`,
          'data-testid': `speed-${speed}`,
          'aria-pressed': 'false',
        },
        `${speed}×`,
      );
      b.addEventListener('click', () => {
        this.fold();
        actions.setSpeed(speed);
      });
      this.items.set(speed, b);
      this.list.append(b);
    }
    this.list.hidden = true;
    const holder = el('span', { class: 'speedholder' });
    holder.append(this.plate, this.list);
    this.group.append(this.pause, holder, this.open);
    this.drawTray();
    const stop = plate({ class: 'stopbtn', 'data-testid': 'jump-stop' }, 'Stop');
    stop.addEventListener('click', () => actions.setSpeed(0));
    this.track.append(this.fill);
    const words = el('span', { class: 'words' });
    const under = el('span', { class: 'under' });
    under.append(this.into, this.track);
    words.append(this.to, under);
    this.line.append(words, stop);
    const alerts = plate({ class: 'stopbtn', 'data-testid': 'told-alerts' }, 'Alerts');
    alerts.addEventListener('click', () => actions.alerts());
    this.told.append(this.toldText, alerts);
    this.drawCard();
  }

  private drawCard(): void {
    const on = plate({ class: 'go jumpon', 'data-testid': 'jump-on' }, '');
    on.append(el('b', {}, 'Jump on'), this.cardTo);
    on.addEventListener('click', () => this.goOn());
    const stay = plate({ 'data-testid': 'jump-stay' }, 'Stay here');
    stay.addEventListener('click', () => {
      this.card.hidden = true;
      this.stopped = false;
      this.actions.stay();
    });
    const acts = el('div', { class: 'jumps' });
    acts.append(stay, on);
    this.card.append(el('h2', {}, 'The jump stopped'), this.cardLine, acts);
  }

  /** The line that stopped the jump, with its "why?", which opens the reasons under it. */
  private drawStop(line: LedgerLine): void {
    const shown = () => this.card.querySelector(':scope > .chain');
    shown()?.remove();
    this.cardLine.textContent = `${line.text} `;
    if (!line.why) return;
    const why = plate({ class: 'why', 'data-testid': 'stop-why' }, 'why?');
    why.addEventListener('click', () => {
      const open = shown();
      this.asked = open ? undefined : line.id;
      if (open) open.remove();
      else this.actions.why(line.id);
    });
    this.cardLine.append(why);
  }

  private drawTray(): void {
    const close = plate({ 'aria-label': 'Close' }, '✕');
    close.addEventListener('click', () => this.fold());
    const head = el('div', { class: 'trayhead' });
    head.append(el('h2', {}, 'Jump ahead'), close);
    const grid = el('div', { class: 'jumps' });
    for (const [span, name] of SPANS) {
      const land = el('small', {}, span === 'next' ? 'whatever comes first' : '');
      this.lands.set(span, land);
      const b = plate(
        { class: span === 'next' ? 'jump go' : 'jump', 'data-testid': `jump-${span}` },
        '',
      );
      b.append(el('b', {}, name), land);
      b.addEventListener('click', () => {
        this.fold();
        this.jumpTo(span);
      });
      grid.append(b);
    }
    const change = plate({ class: 'link', 'data-testid': 'tray-stops' }, 'Change what stops play');
    change.addEventListener('click', () => {
      this.fold();
      this.actions.stops();
    });
    const about = el('p', { class: 'aside' });
    about.append(this.note, ' ', change);
    this.tray.append(head, grid, about);
  }

  /** Time is asked to run: an open decision card's choice (or its Say nothing) goes first. True
   * when another card asks before that; its Go on then does what was asked. */
  holds(asked: Held): boolean {
    this.held = this.decision.commit() ? asked : undefined;
    return !!this.held;
  }

  /** A jump sets out, unless a card holds it. */
  private jumpTo(span: JumpSpan): void {
    if (!this.holds({ span })) this.actions.jump(span);
  }

  /** The open decision card, up only while paused, over the stop card's place. */
  private showDecision(card: CardView | undefined, paused: boolean): void {
    this.decision.show(card, paused, this.actions.recapUp());
    if (this.decision.open) this.card.hidden = true;
  }

  /** A decision card's Go on: what an earlier card held up, else Jump on where a jump stopped
   * early, else play at the last speed. */
  goOn(): void {
    const next = this.held ?? (this.stopped ? { span: this.again } : { speed: this.shown });
    if ('span' in next) this.jumpTo(next.span);
    else this.actions.setSpeed(next.speed);
    if (this.held) return;
    this.stopped = false;
    this.card.hidden = true;
  }

  /** The decision card folded or opened by hand: a jump's stop card, if any, shows beside a folded
   * one. Not when a page folded it: the stop card would cover that page. */
  private uncover(folded: boolean): void {
    if (!folded) this.told.hidden = true;
    this.card.hidden = !folded || !this.stopped;
  }

  /** A "why?" was answered: the card that asked shows the chain. */
  causes({ id }: { id: number }, chain: () => HTMLElement): void {
    this.decision.causes(id, chain);
    if (this.asked !== id) return;
    this.asked = undefined;
    this.cardLine.after(chain());
  }

  /** A world began or loaded: no stop card from the last one. */
  reset(): void {
    this.card.hidden = true;
    this.told.hidden = true;
    this.stopped = false;
    this.held = undefined;
    this.decision.reset();
  }

  /** Opens the speed list or the tray (closing the other), or folds both. An open card would cover
   * the tray, so it folds to its line, its choice kept (V-429). */
  fold(which?: 'list' | 'tray'): void {
    this.list.hidden = which !== 'list';
    this.tray.hidden = which !== 'tray';
    this.plate.setAttribute('aria-expanded', String(which === 'list'));
    this.open.setAttribute('aria-expanded', String(which === 'tray'));
    if (which === 'tray') this.decision.fold();
    if (which) this.actions.opened();
  }

  /** The kinds set to Pause, for the tray's note on what ends a jump early. */
  pauseKinds(names: readonly string[]): void {
    const what = names.length
      ? `A jump stops early for ${listed(names.map((n) => n.toLowerCase()))}.`
      : 'Nothing is set to Pause, so a jump runs to its end.';
    this.note.textContent = `Every hour still happens on the way; you just watch it fast. ${what}`;
  }

  show(s: {
    speed: Speed;
    skipping: boolean;
    jump?: JumpView;
    jumpEnd?: JumpEndView;
    landings: LandingsView;
    card?: CardView;
  }): void {
    const { speed, skipping, jump, jumpEnd, landings } = s;
    const running = skipping || speed !== 0;
    this.showStop(jumpEnd, running);
    this.showDecision(s.card, !running);
    if (jumpEnd?.line) this.tell(jumpEnd.line);
    else if (running) this.told.hidden = true;
    if (speed !== 0) this.shown = speed;
    this.pause.setAttribute('aria-pressed', String(!skipping && speed === 0));
    this.plate.setAttribute('aria-pressed', String(!skipping && speed !== 0));
    this.plate.textContent = `${this.shown}×`;
    this.plate.setAttribute('aria-label', `Speed ${this.shown}×, choose a speed`);
    for (const [k, b] of this.items) b.setAttribute('aria-pressed', String(k === this.shown));
    this.open.setAttribute('aria-pressed', String(skipping || !this.tray.hidden));
    for (const span of ['month', 'season', 'year'] as const)
      this.lands.get(span)!.textContent = `to ${landings[span]}`;
    this.line.hidden = !skipping;
    if (jump) this.drawJump(jump);
  }

  /** The stop card comes up where a jump stopped early, and goes once time runs again. */
  private showStop(end: JumpEndView | undefined, running: boolean): void {
    if (end?.line && !end.landed) {
      this.again = end.span;
      this.drawStop(end.line);
      this.cardTo.textContent = `to ${end.to}`;
      this.card.hidden = false;
      this.stopped = true;
      this.fold();
    } else if (running) {
      this.card.hidden = true;
      this.stopped = false;
    }
  }

  /** Another page is up, or none: what a jump stopped for is said once. */
  turned(page: PanelKind | undefined): void {
    if (page !== this.page) this.told.hidden = true;
    this.page = page;
  }

  /** Names the line a jump stopped on, where a page hides both the news and the stop card. */
  private tell(line: LedgerLine): void {
    this.toldText.textContent = line.text;
    const covered = this.page && !TELLS.has(this.page) && matchMedia(COVERS).matches;
    this.told.hidden = !covered || this.decision.open;
  }

  /** Where a jump is going, the season or year it lands in, and how far it has come. */
  private drawJump(jump: JumpView): void {
    const [day, into = ''] = jump.to.split(', ');
    this.to.textContent = jump.span === 'next' ? 'Running to the next event' : `Jumping to ${day}`;
    this.into.textContent = jump.span === 'next' ? '' : into;
    this.track.hidden = jump.done === undefined;
    this.fill.style.width = `${Math.round((jump.done ?? 0) * 100)}%`;
  }
}
