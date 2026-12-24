// The five words along the foot of the screen (8U Slice 3, docs/FIRELIT_CLOTH.md): Valley, People,
// Laws, Stores and Moot. They stay in view under every page; the lit word is the page that is up,
// and a tap on it goes back to the map. With no page up the player is in the valley, so its word
// is lit too; so from any other page it goes back there, and from the map it opens its own.
import { el } from './dom.ts';
import type { PanelKind } from './panel.ts';

type Word = 'town' | 'people' | 'laws' | 'stock' | 'asks';

const WORDS: readonly [Word, string][] = [
  ['town', 'Valley'],
  ['people', 'People'],
  ['laws', 'Laws'],
  ['stock', 'Stores'],
  ['asks', 'Moot'],
];

/** The word each page belongs to; the book's pages belong to none. */
const HOME: Partial<Record<PanelKind, Word>> = {
  town: 'town',
  river: 'town',
  hall: 'town',
  market: 'town',
  work: 'people',
  people: 'people',
  person: 'people',
  life: 'people',
  laws: 'laws',
  stock: 'stock',
  build: 'stock',
  asks: 'asks',
};

export class Menu {
  readonly root = el('nav', { class: 'menuwords', 'aria-label': 'Menu' });
  private readonly words = new Map<Word, HTMLButtonElement>();
  private up = false;

  /** `go` opens a word's page, or the map when that page (or one under it) is up. */
  constructor(go: (kind: Word | undefined) => void) {
    for (const [kind, label] of WORDS) {
      const b = el(
        'button',
        { type: 'button', 'aria-pressed': 'false', 'data-testid': `menu-${label.toLowerCase()}` },
        label,
      );
      b.addEventListener('click', () =>
        go(
          this.up && (kind === 'town' || b.getAttribute('aria-pressed') === 'true')
            ? undefined
            : kind,
        ),
      );
      this.words.set(kind, b);
      this.root.append(b);
    }
    this.show(undefined);
  }

  /** The page that is up, if any. */
  show(kind: PanelKind | undefined): void {
    this.up = !!kind;
    const home = kind && HOME[kind];
    for (const [k, b] of this.words) b.setAttribute('aria-pressed', String(k === home));
    this.words.get('town')!.classList.toggle('here', !kind);
  }

  /** The red count of asks and petitions waiting for an answer; none at 0. */
  asks(waiting: number): void {
    const moot = this.words.get('asks')!;
    if (moot.dataset['waiting'] === String(waiting)) return;
    moot.dataset['waiting'] = String(waiting);
    moot.replaceChildren('Moot');
    if (waiting)
      moot.append(el('span', { class: 'askcount', 'data-testid': 'asks-badge' }, String(waiting)));
    moot.setAttribute('aria-label', waiting ? `Moot, ${waiting} waiting for an answer` : 'Moot');
  }
}
