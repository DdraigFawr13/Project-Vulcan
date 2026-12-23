// The title screen (P2.1, drawn anew in 8U Slice 6): cloth hung under the last valley. Continue is
// one tap, and the line under the buttons names the valley and the date it opens; New game opens the region map. With no save, or one that
// fails its check, only New game shows, on plain cloth, with the reason.
import { el } from './dom.ts';

/** Why Continue is missing when the newest save is refused. */
export const OLD_SAVE =
  'Your last game was saved by an older version of the game, so it cannot be continued.';

/** Why Continue is missing when the newest save fails its check for another reason. */
export const refusedNote = (reason: string): string =>
  `Your last game could not be continued. ${reason}`;

export interface TitleActions {
  continue(): void;
  newGame(): void;
}

export class Title {
  private readonly root = el('div', { class: 'title', 'data-testid': 'title' });
  private readonly go = el('button', { type: 'button', class: 'big primary', disabled: '' });
  private readonly fresh = el('button', { type: 'button', class: 'big' }, 'New game');
  private readonly note = el('p', { class: 'tnote' });

  constructor(parent: HTMLElement, actions: TitleActions) {
    this.go.textContent = 'Continue';
    this.note.textContent = 'Opening your last game';
    this.go.addEventListener('click', () => actions.continue());
    this.fresh.addEventListener('click', () => actions.newGame());
    const page = el('div', { class: 'hung' });
    page.append(
      el('div', { class: 'logo' }, 'Project Vulcan'),
      el('div', { class: 'wt' }, 'working title'),
      el('div', { class: 'rule', 'aria-hidden': 'true' }),
      this.go,
      this.fresh,
      this.note,
    );
    this.root.append(page);
    parent.append(this.root);
  }

  /** A save is loading behind the title: Continue shows, waiting for it. */
  loading(): void {
    this.root.classList.remove('plain');
    this.go.hidden = false;
    this.fresh.classList.remove('primary');
  }

  /** The save is in: Continue names its valley and date. */
  ready(place: string, date: string): void {
    this.go.disabled = false;
    this.note.textContent = `Continue opens ${place} · ${date}`;
  }

  /** Nothing to continue: New game only; `reason` says why a save could not be. */
  empty(reason = ''): void {
    this.root.classList.add('plain');
    this.go.hidden = true;
    this.fresh.classList.add('primary');
    this.note.textContent = reason;
  }

  hide(): void {
    this.root.remove();
  }
}
