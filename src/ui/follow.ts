// Whom the player follows (Phase 8P Slice 6, docs/SOMEONE_TO_FOLLOW.md): one person at a time, a
// setting of this page on this device, kept per valley as the pins are; never a command, never in the
// save, and no order to anyone (V-041). Away or outlawed, they are still followed. Once they are dead,
// gone or taken their life is to be read, once (`over`), and then nobody is followed but one taken
// and awaited.
import type { PersonView } from '../worker/index.ts';
import { el } from './dom.ts';
import { kept } from './pins.ts';

const KEY = 'vulcan.follow.';

interface Followed {
  id?: number;
  /** Their life was read when they were taken; it opens again only if they are lost for good. */
  taken?: boolean;
  /** Whom to follow was asked once in this valley, or the player chose for themselves. */
  asked?: boolean;
}

/** An eye, for whoever is followed. */
export function eye(cls = 'eye'): HTMLElement {
  return el('i', { class: cls, 'aria-hidden': 'true' });
}

export class Follow {
  private valley = '';
  private now: Followed = {};
  /** They are dead, gone or taken, and their life has not been read yet. */
  over = false;
  private readonly changed: (id: number | undefined) => void;

  /** `changed` is told who is followed, or nobody, when a valley opens and after each change. */
  constructor(changed: (id: number | undefined) => void) {
    this.changed = changed;
  }

  get id(): number | undefined {
    return this.now.id;
  }

  /** Whether the player has yet to be asked whom to follow in this valley. */
  get unasked(): boolean {
    return !this.now.asked && this.now.id === undefined;
  }

  /** A valley began or loaded. */
  open(valley: string, people: readonly PersonView[]): void {
    this.valley = valley;
    [this.now, this.over] = [{}, false];
    try {
      const { id, taken, asked } = JSON.parse(localStorage.getItem(KEY + valley) ?? '{}') as Record<
        string,
        unknown
      >;
      this.now = {
        ...(typeof id === 'number' && { id }),
        ...{ taken: taken === true, asked: asked === true },
      };
    } catch {
      // storage blocked or the kept value spoilt: nobody
    }
    // Another game of this valley may have no such person yet.
    if (!people.some((p) => p.id === this.now.id)) delete this.now.id;
    this.people(people);
    this.changed(this.now.id);
  }

  /** Someone came, left, died or was taken. */
  people(people: readonly PersonView[]): void {
    if (this.now.id === undefined) return;
    const p = people.find((q) => q.id === this.now.id);
    this.over = !kept(p) || (!!p?.taken && !this.now.taken);
    if (p && kept(p) && !p.taken) this.now.taken = false;
  }

  /** Follows `id`, or nobody. */
  set(id: number | undefined): void {
    this.over = false;
    this.put({ asked: true, ...(id !== undefined && { id }) });
    this.changed(id);
  }

  /** Whom to follow has been asked. */
  ask(): void {
    this.put({ ...this.now, asked: true });
  }

  /** Their life has been opened: one taken is followed on, anyone else no more. */
  read(p: PersonView | undefined): void {
    if (!p?.taken) return this.set(undefined);
    this.over = false;
    this.put({ ...this.now, taken: true });
    this.changed(this.now.id);
  }

  /** "Follow" on a person's page, "Following" on ember while on; a tap turns it. */
  button(p: PersonView): HTMLElement[] {
    if (!kept(p)) return [];
    const b = el('button', { type: 'button', class: 'patchbtn follow', 'data-testid': 'follow' });
    const show = () => {
      const on = this.now.id === p.id;
      b.setAttribute('aria-pressed', String(on));
      b.replaceChildren(...(on ? [eye()] : []), on ? 'Following' : 'Follow');
    };
    b.addEventListener('click', () => {
      this.set(this.now.id === p.id ? undefined : p.id);
      show();
    });
    show();
    return [b];
  }

  private put(now: Followed): void {
    this.now = now;
    try {
      localStorage.setItem(KEY + this.valley, JSON.stringify(now));
    } catch {
      // storage blocked: it holds for this visit only
    }
  }
}
