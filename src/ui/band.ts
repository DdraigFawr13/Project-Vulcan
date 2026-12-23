// The band under the map (8U Slice 3, docs/FIRELIT_CLOTH.md): four people as sewn figures and "N
// more", five when the colony is five, nine and "N more" on a wide screen. The worker sends the
// order and who needs the player (bandview.ts); this only lays it out. A figure opens that person's
// page; "N more" opens everyone.
import type { PersonView, WalkerView } from '../worker/index.ts';
import { el } from './dom.ts';
import { figure } from './folkfigure.ts';
import { giftMark } from './giftmarks.ts';

/** Places in the band on a phone and on a wide screen, "N more" among them. */
const PLACES = { phone: 5, wide: 10 } as const;
/** On the map or in the ground, but with no place in the band. */
const OUT = new Set(['stranger', 'buried']);
/** The rest, crowded small behind "N more". */
const CROWD = 6;

export interface BandActions {
  person(p: PersonView): void;
  more(): void;
  /** The Work sheet, from the list behind "N more". */
  work(): void;
}

const mark = (cls: string, text = ''): HTMLElement =>
  el('span', { class: cls, 'aria-hidden': 'true', hidden: '' }, text);

export class Band {
  readonly root = el('div', { class: 'folk', 'data-testid': 'strip' });
  private readonly more = el('button', {
    type: 'button',
    class: 'bandmore',
    'data-testid': 'band-more',
  });
  private readonly wide = matchMedia('(min-width: 641px)');
  /** Each person's place, made when they first stand in the band. */
  private slots = new Map<number, HTMLElement>();
  private people = new Map<number, PersonView>();
  private walkers = new Map<number, WalkerView>();
  /** The worker's order; undefined until a world's first snapshot. */
  private order: readonly number[] | undefined;
  private pins: readonly number[] = [];
  private selected: number | undefined;
  /** What is laid out now, so places move only when the layout does. */
  private laid = '';

  private readonly actions: BandActions;

  constructor(actions: BandActions) {
    this.actions = actions;
    this.root.addEventListener('click', (e) => {
      const slot = (e.target as HTMLElement).closest<HTMLElement>('[data-person]');
      const p = this.people.get(Number(slot?.dataset['person']));
      if (p) actions.person(p);
    });
    this.more.addEventListener('click', () => actions.more());
    this.wide.addEventListener('change', () => this.lay());
  }

  /** A world began or loaded: nothing of the last one stays. */
  reset(): void {
    this.order = undefined;
    this.walkers.clear();
  }

  setPeople(people: readonly PersonView[]): void {
    this.people = new Map(people.filter((p) => !OUT.has(p.status)).map((p) => [p.id, p]));
    this.slots.clear();
    this.laid = '';
    this.lay();
  }

  /** The worker's order, best place first; it comes only when it changes. */
  setOrder(order: readonly number[]): void {
    this.order = order;
    this.lay();
  }

  setWalkers(walkers: readonly WalkerView[]): void {
    this.walkers = new Map(walkers.map((w) => [w.id, w]));
    this.lay();
    for (const id of this.shown()) this.dress(id);
  }

  setPins(ids: readonly number[]): void {
    this.pins = ids;
    for (const id of this.shown()) this.dress(id);
  }

  /** The person whose page is open is lit. */
  select(id: number | undefined): void {
    this.selected = id;
    for (const [k, slot] of this.slots) slot.classList.toggle('sel', k === id);
  }

  /** Everyone with a place, in order; before the first snapshot, as they came. */
  private everyone(): number[] {
    return (this.order ?? [...this.people.keys()]).filter((id) => this.people.has(id));
  }

  private isDead = (id: number): boolean => this.walkers.get(id)?.health?.badge === 'dead';

  /** Everyone by name in the band's order, for the page behind "N more": those who need you with
   * their word, and a key for what it shows. */
  list(): { key: string; rows: HTMLElement[] } {
    const all = this.everyone().map((id) => {
      const p = this.people.get(id)!;
      const w = this.walkers.get(id);
      const word = p.taken ? 'Taken' : this.isDead(id) ? 'Dead' : (w?.needsYou ?? w?.mood.word);
      return { p, word: word ?? '', needs: !!w?.needsYou };
    });
    const rows = all.map(({ p, word, needs }) => {
      const row = el('button', {
        type: 'button',
        class: needs ? 'everyone needs' : 'everyone',
        'data-testid': 'everyone',
      });
      row.append(el('b', {}, p.name), el('span', {}, needs ? `! ${word}` : word));
      row.addEventListener('click', () => this.actions.person(p));
      return row;
    });
    const work = el('button', { type: 'button' }, 'Who does what work');
    work.addEventListener('click', () => this.actions.work());
    return {
      key: JSON.stringify(all.map((r) => [r.p.id, r.word, r.needs])),
      rows: [work, ...rows],
    };
  }

  private shown(): number[] {
    const all = this.everyone();
    const places = this.wide.matches ? PLACES.wide : PLACES.phone;
    return all.length <= places ? all : all.slice(0, places - 1);
  }

  private lay(): void {
    const all = this.everyone();
    const shown = this.shown();
    const rest = all.slice(shown.length);
    const need = rest.filter((id) => this.walkers.get(id)?.needsYou).length;
    const lost = rest.slice(0, CROWD).map((id) => this.isDead(id));
    const key = JSON.stringify([shown, rest.slice(0, CROWD), lost, rest.length, need]);
    if (key === this.laid) return;
    this.laid = key;
    const slots = shown.map((id) => this.slots.get(id) ?? this.slot(this.people.get(id)!));
    if (rest.length) this.crowd(rest, need);
    this.root.replaceChildren(...slots, ...(rest.length ? [this.more] : []));
    this.root.hidden = !all.length;
    for (const id of shown) this.dress(id);
  }

  /** One person's place: the figure, its marks and the name. */
  private slot(p: PersonView): HTMLElement {
    const slot = el('button', {
      type: 'button',
      class: p.id === this.selected ? 'pslot sel' : 'pslot',
      'data-person': String(p.id),
      'data-name': p.name,
      'aria-label': p.name,
    });
    const { canvas, head } = figure(p);
    slot.style.setProperty('--head', `${Math.round(head)}px`);
    const stand = el('span', { class: 'stand' });
    stand.append(canvas);
    slot.append(
      stand,
      mark('bang', '!'),
      mark('pinmark'),
      mark('darkmark'),
      mark('hbadge', '+'),
      el('span', { class: 'ntag', 'data-testid': 'need-tag', hidden: '' }),
      el('span', { class: 'pname' }, p.name.split(' ')[0]!),
    );
    // Taken by the Fair Folk (P7 Slice 9, V-364 q4): greyed and labelled, not grey alone.
    if (p.taken) {
      slot.classList.add('taken');
      slot.append(el('span', { class: 'ptaken', 'data-testid': 'taken-face' }, 'taken'));
    }
    this.slots.set(p.id, slot);
    return slot;
  }

  /** "14 more" over a few of them, small; ember, with how many, when some of them need you. */
  private crowd(rest: readonly number[], need: number): void {
    const words = need ? `, ${need} of them ${need === 1 ? 'needs' : 'need'} you` : '';
    const stand = el('span', { class: 'stand crowd' });
    for (const id of rest.slice(0, CROWD)) {
      const p = this.people.get(id)!;
      const { canvas } = figure(p);
      const small = el('canvas', { class: 'sewn', 'aria-hidden': 'true' });
      [small.width, small.height] = [canvas.width / 2, canvas.height / 2];
      small.getContext('2d')?.drawImage(canvas, 0, 0, small.width, small.height);
      small.classList.toggle('lost', !!p.taken || this.isDead(id));
      stand.append(small);
    }
    this.more.replaceChildren(stand, el('span', { class: 'pname' }, `${rest.length} more`));
    if (need) this.more.append(el('span', { class: 'bang', 'aria-hidden': 'true' }, String(need)));
    this.more.classList.toggle('needs', need > 0);
    this.more.setAttribute('aria-label', `The other ${rest.length} people${words}`);
  }

  /** What a place shows now, and the same in words for its label. */
  private dress(id: number): void {
    const slot = this.slots.get(id);
    const p = this.people.get(id);
    if (!slot || !p) return;
    const pinned = this.pins.includes(id);
    const w = this.walkers.get(id);
    const said = [p.name];
    if (p.taken) said.push('taken by the Fair Folk');
    else if (w) said.push(...worn(slot, w));
    if (pinned) said.push('pinned');
    const bang = slot.querySelector<HTMLElement>('.bang')!;
    slot.querySelector<HTMLElement>('.pinmark')!.hidden = !pinned || !bang.hidden;
    const label = said.join(', ');
    if (slot.getAttribute('aria-label') !== label) slot.setAttribute('aria-label', label);
  }
}

/** Dresses `slot` in what the walker's view says, and gives it in words. */
function worn(slot: HTMLElement, w: WalkerView): string[] {
  const of = (cls: string) => slot.querySelector<HTMLElement>(`.${cls}`)!;
  const badge = w.health?.badge;
  const dead = badge === 'dead';
  slot.classList.toggle('low', w.mood.low && w.mood.share >= 20);
  slot.classList.toggle('bad', w.mood.low && w.mood.share < 20);
  slot.classList.toggle('needs', !!w.needsYou);
  slot.classList.toggle('dead', dead);
  slot.classList.toggle('hurt', badge === 'hurt');
  // "!" on whoever needs the player; the dead have a "†" in its place until buried (P5.8).
  of('bang').hidden = !w.needsYou && !dead;
  of('bang').textContent = dead ? '†' : '!';
  of('hbadge').hidden = badge !== 'hurt';
  // The worst of food, rest, warmth and water (V-391): amber once it is an alert.
  // Whoever needs the player shows why in its place.
  const tag = dead ? undefined : w.needsYou ? { word: w.needsYou, alert: true } : w.tag;
  of('ntag').hidden = !tag;
  of('ntag').textContent = tag?.word ?? '';
  of('ntag').classList.toggle('alert', !!tag?.alert);
  // A dark path (6E Slice 5), for the player alone: hollow while secret, filled once known.
  const dark = w.dark?.now;
  of('darkmark').hidden = !dark;
  of('darkmark').classList.toggle('known', !!dark?.known);
  const said = [dead ? 'dead' : badge === 'hurt' ? 'hurt' : w.mood.word];
  if (tag) said.push(tag.word.toLowerCase());
  if (w.needsYou) said.push('needs you');
  if (dark) said.push(`on a dark path (${dark.known ? 'known' : 'secret'})`);
  const gift = giftFace(slot, w);
  if (gift) said.push(gift);
  return said;
}

/** The gilt school mark at the lower right of a Gifted figure (P7 Slice 5, V-338 q3), for the player
 * alone: hollow while secret, filled once known; gone with a spent gift. */
function giftFace(slot: HTMLElement, w: WalkerView): string {
  const g = w.gift;
  let svg = slot.querySelector<SVGSVGElement>('svg.gface');
  if (g?.known === undefined) {
    svg?.remove();
    return '';
  }
  if (svg?.dataset['school'] !== g.school) {
    svg?.remove();
    svg = giftMark(g.school, 'gface');
    svg.dataset['school'] = g.school;
    slot.append(svg);
  }
  svg.classList.toggle('known', !!g.known);
  return `Gifted (${g.known ? 'known' : 'secret'})`;
}
