// Pins (8U Slice 3): people the player keeps in the band under the map. A setting of this page on
// this device, kept per valley, newest first; never a command, never in the save, and no order to
// anyone (V-041). Whoever dies or leaves loses the pin.
import type { PersonView } from '../worker/index.ts';
import { el } from './dom.ts';

const KEY = 'vulcan.pins.';
/** Still of the valley: at home, away, outlawed, or taken and awaited. */
export const kept = (p: PersonView | undefined): boolean =>
  !!p && (['alive', 'away', 'outlaw'].includes(p.status) || p.taken !== undefined);

export class Pins {
  private valley = '';
  private ids: number[] = [];
  private readonly changed: (ids: readonly number[]) => void;

  /** `changed` is told the pins, newest first, when a valley opens and after each change. */
  constructor(changed: (ids: readonly number[]) => void) {
    this.changed = changed;
  }

  /** A valley began or loaded: its pins come from this device. */
  open(valley: string, people: readonly PersonView[]): void {
    this.valley = valley;
    this.ids = [];
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY + valley) ?? '[]');
      if (Array.isArray(saved)) this.ids = saved.filter((id) => typeof id === 'number');
    } catch {
      // storage blocked or the kept value spoilt: no pins
    }
    this.ids = this.ids.filter((id) => kept(people.find((p) => p.id === id)));
    this.changed(this.ids);
  }

  /** Someone came, left or died. */
  people(people: readonly PersonView[]): void {
    const still = this.ids.filter((id) => kept(people.find((p) => p.id === id)));
    if (still.length !== this.ids.length) this.set(still);
  }

  /** The pin by the name on a person's page; none for the dead or a stranger. */
  button = (p: PersonView): HTMLElement[] => {
    if (!kept(p)) return [];
    const { id } = p;
    const b = el('button', { type: 'button', class: 'pin round', 'data-testid': 'pin' });
    const show = () => {
      const on = this.ids.includes(id);
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Pinned' : 'Pin');
    };
    b.addEventListener('click', () => {
      this.set(this.ids.includes(id) ? this.ids.filter((x) => x !== id) : [id, ...this.ids]);
      show();
    });
    show();
    return [b];
  };

  private set(ids: number[]): void {
    this.ids = ids;
    try {
      localStorage.setItem(KEY + this.valley, JSON.stringify(ids));
    } catch {
      // storage blocked: the pins hold for this visit only
    }
    this.changed(ids);
  }
}
