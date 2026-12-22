// The play screen's people and alerts (P2.6): a portrait strip under the bar, each face in an
// iron frame with a mood ring, and the alert line: the newest notable line with a count of those
// not yet read. A face opens that person's sheet and finds them on the map; the Names button at
// the strip's end names everyone on the map (a view aid, never an order). The alert line opens the Alerts sheet, whose
// Show moves the camera to where it happened, never a person (V-015). Notable is the worker's
// word (content `events`), never worked out here (GAME-02).
import type { LedgerLine, PersonView, RingView, WalkerView } from '../worker/index.ts';
import { el } from './dom.ts';
import { portrait } from './portrait.ts';
import { giftMark } from './giftmarks.ts';

/** The Alerts sheet keeps this many newest alerts. */
const ALERTS = 100;

export interface PlayActions {
  person(p: PersonView): void;
  /** A face was tapped: the camera finds that person. */
  find(p: PersonView): void;
  /** The names button: ring and name everyone on the map, or stop. */
  names(on: boolean): void;
  alerts(): void;
  /** The bell plate (P8 Slice 3, V-378 q2): one tap rings it, a second stands it down. */
  bell(on: boolean): void;
}

export class Play {
  private readonly strip = el('div', { class: 'strip', 'data-testid': 'strip' });
  /** The faces, which scroll sideways in a colony too large for the screen; Names stays put. */
  private readonly row = el('div', { class: 'facerow' });
  private readonly plate = el('button', {
    type: 'button',
    class: 'alertplate',
    'data-testid': 'alert',
    hidden: '',
  });
  /** The bell, a 48 by 44 px plate at the alert line's right end, always there; ember while it
   * rings (P8 Slice 3, V-378 q2). The ring shows as sent until a snapshot carries it. */
  private readonly bell = el(
    'button',
    { type: 'button', class: 'bellplate', 'data-testid': 'bell', 'aria-pressed': 'false' },
    'Bell',
  );
  private ringing = false;
  /** The ring sent and not yet seen in a snapshot. */
  private sent: boolean | undefined;
  private readonly names = el('button', {
    type: 'button',
    class: 'namesbtn',
    'data-testid': 'names',
    'aria-pressed': 'false',
  });
  private readonly faces = new Map<number, HTMLElement>();
  private people: readonly PersonView[] = [];
  private list: LedgerLine[] = [];
  private unread = 0;

  constructor(bar: HTMLElement, actions: PlayActions) {
    this.plate.addEventListener('click', () => actions.alerts());
    this.bell.addEventListener('click', () => {
      this.sent = !this.ringing;
      this.showBell(this.sent);
      actions.bell(this.sent);
    });
    this.strip.addEventListener('click', (e) => {
      const id = Number(
        (e.target as HTMLElement).closest<HTMLElement>('[data-person]')?.dataset['person'],
      );
      const p = this.people.find((x) => x.id === id);
      if (!p) return;
      actions.person(p);
      actions.find(p);
    });
    this.names.textContent = 'Names';
    this.names.addEventListener('click', (e) => {
      e.stopPropagation();
      const on = this.names.getAttribute('aria-pressed') !== 'true';
      this.names.setAttribute('aria-pressed', String(on));
      actions.names(on);
    });
    this.row.addEventListener('scroll', () => this.edge(), { passive: true });
    this.strip.append(this.row, this.names);
    const row = el('div', { class: 'alertrow' });
    row.append(this.plate, this.bell);
    bar.append(this.strip, row);
  }

  /** The bell as the latest snapshot has it. */
  setBell(view: RingView): void {
    if (this.sent !== undefined && view.ringing !== this.sent) return;
    this.sent = undefined;
    if (view.ringing !== this.ringing) this.showBell(view.ringing);
  }

  private showBell(on: boolean): void {
    this.ringing = on;
    this.bell.setAttribute('aria-pressed', String(on));
    this.bell.setAttribute('aria-label', on ? 'The bell rings: stand it down' : 'Ring the bell');
  }

  /** The colony, as the world began or loaded: a face for each, not for strangers (P5.9), who
   * are on the map and open from there. `keep` holds the alerts when someone came or left. */
  setPeople(people: readonly PersonView[], keep = false): void {
    this.people = people;
    this.faces.clear();
    const faces = people.filter((p) => p.status !== 'stranger');
    this.row.replaceChildren(
      ...faces.map((p) => {
        const slot = el('button', {
          type: 'button',
          class: 'pslot',
          'data-person': String(p.id),
          'aria-label': p.name,
          'data-name': p.name,
        });
        const face = el('span', { class: 'face' });
        face.append(portrait(p, 40 / 32, true));
        slot.append(
          face,
          el('span', { class: 'hbadge', 'aria-hidden': 'true', hidden: '' }),
          el('span', { class: 'darkmark', 'aria-hidden': 'true', hidden: '' }),
          el('span', { class: 'ntag', 'data-testid': 'need-tag', hidden: '' }),
          el('span', { class: 'pname' }, p.name.split(' ')[0]!),
        );
        // Taken by the Fair Folk (P7 Slice 9, V-364 q4): greyed and labelled, not grey alone.
        if (p.taken) {
          slot.classList.add('taken');
          slot.setAttribute('aria-label', `${p.name}, taken by the Fair Folk`);
          face.append(el('span', { class: 'ptaken', 'data-testid': 'taken-face' }, 'taken'));
        }
        this.faces.set(p.id, slot);
        return slot;
      }),
    );
    this.strip.hidden = !faces.length;
    this.edge();
    if (keep) return;
    this.list = [];
    this.unread = 0;
    this.showPlate();
  }

  /** Mood rings from this snapshot: green content, amber under the warning line, red at the worst. */
  setWalkers(walkers: readonly WalkerView[]): void {
    let gone = false;
    for (const w of walkers) {
      const slot = this.faces.get(w.id);
      if (!slot) continue;
      slot.classList.toggle('low', w.mood.low && w.mood.share >= 20);
      slot.classList.toggle('bad', w.mood.low && w.mood.share < 20);
      // Hurt: a red "+"; dead until buried: a greyed face and a "†"; the buried leave (P5.6, P5.8).
      const badge = w.health?.badge;
      if (slot.hidden !== !!w.health?.buried) {
        slot.hidden = !!w.health?.buried;
        gone = true;
      }
      slot.classList.toggle('hurt', badge === 'hurt');
      slot.classList.toggle('dead', badge === 'dead');
      const mark = slot.querySelector<HTMLElement>('.hbadge');
      if (mark) {
        mark.hidden = !badge;
        mark.textContent = badge === 'dead' ? '†' : '+';
      }
      const need = needTag(slot, w, badge === 'dead');
      const state = (badge === 'dead' ? 'dead' : badge === 'hurt' ? 'hurt' : w.mood.word) + need;
      const dark = darkMark(slot, w);
      const gift = giftFace(slot, w);
      slot.setAttribute('aria-label', `${slot.dataset['name'] ?? ''}, ${state}${dark}${gift}`);
    }
    if (gone) this.edge();
  }

  /** Fade the row's end while faces lie past it. */
  private edge(): void {
    const r = this.row;
    r.classList.toggle('more', r.scrollLeft + r.clientWidth < r.scrollWidth - 1);
  }

  /** The person whose sheet is open is ringed in ember. */
  select(id: number | undefined): void {
    for (const [k, slot] of this.faces) slot.classList.toggle('sel', k === id);
    // In a colony too large for the screen, the strip scrolls to the ringed face.
    this.faces.get(id ?? -1)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  /** New ledger lines: the notable ones become alerts, unread unless the world just loaded. */
  addLines(lines: readonly LedgerLine[], unread = true): void {
    const fresh = lines.filter((l) => l.notable);
    if (!fresh.length) return;
    this.list = [...fresh.reverse(), ...this.list].slice(0, ALERTS);
    if (unread) this.unread += fresh.length;
    this.showPlate();
  }

  /** Alerts newest first; reading them clears the count. */
  read(): readonly LedgerLine[] {
    this.unread = 0;
    this.showPlate();
    return this.list;
  }

  private showPlate(): void {
    const top = this.list[0];
    this.plate.hidden = !top;
    if (!top) return;
    const text = el('span', { class: 'txt' }, el('b', {}, top.text));
    if (top.where) text.append(` · ${top.where.words}`);
    this.plate.replaceChildren(text);
    if (this.unread)
      this.plate.append(el('span', { class: 'count' }, String(Math.min(this.unread, 99))));
    this.plate.setAttribute('aria-label', `Alerts: ${top.text}`);
  }
}

/** A small ink diamond on the face of one who walks a dark path (6E Slice 5, for the player
 * alone): hollow while secret, filled once the valley knows. Its words for the slot's label. */
function darkMark(slot: HTMLElement, w: WalkerView): string {
  const mark = slot.querySelector<HTMLElement>('.darkmark');
  const now = w.dark?.now;
  if (mark) {
    mark.hidden = !now;
    mark.classList.toggle('known', !!now?.known);
  }
  return now ? `, on a dark path (${now.known ? 'known' : 'secret'})` : '';
}

/** The gilt school mark at the lower right of a Gifted face (P7 Slice 5, V-338 q3), for the player
 * alone: hollow while secret, filled once known; gone with a spent gift. Its words for the label. */
function giftFace(slot: HTMLElement, w: WalkerView): string {
  const g = w.gift;
  const on = g?.known !== undefined;
  let mark = slot.querySelector<SVGSVGElement>('svg.gface');
  if (on && mark?.dataset['school'] !== g!.school) {
    mark?.remove();
    mark = giftMark(g!.school, 'gface');
    mark.dataset['school'] = g!.school;
    slot.append(mark);
  }
  if (!on) mark?.remove();
  mark?.classList.toggle('known', !!g?.known);
  return on ? `, Gifted (${g!.known ? 'known' : 'secret'})` : '';
}

/** The worst of food, rest, warmth and water on the face (V-391): a small tag while it passes,
 * amber once it is an alert; none on the dead. Its word for the face's label. */
function needTag(slot: HTMLElement, w: WalkerView, dead: boolean): string {
  const tag = slot.querySelector<HTMLElement>('.ntag');
  const shown = !!w.tag && !dead;
  if (tag) {
    tag.hidden = !shown;
    tag.textContent = w.tag?.word ?? '';
    tag.classList.toggle('alert', !!w.tag?.alert);
  }
  return shown ? `, ${w.tag!.word.toLowerCase()}` : '';
}
