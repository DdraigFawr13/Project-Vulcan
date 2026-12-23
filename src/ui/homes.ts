// People by home (8U Slice 4, docs/FIRELIT_CLOTH.md "People"): the homes with someone who needs the
// player first, then the order they were built; then whoever has no home yet, the dead not yet buried
// and the taken. A small village shows every face on its home's cloth; a big one a line a home, which
// opens in place. Who sleeps where and who needs the player are the worker's (GAME-02).
import { plural, type HomeView, type PersonView, type WalkerView } from '../worker/index.ts';
import { first } from './bywork.ts';
import { el } from './dom.ts';
import { face } from './folkfigure.ts';
import type { Panel } from './panel.ts';
import type { Folk } from './tiestab.ts';

/** Up to this many people every face shows; above it each home is one line. */
const FACES = 24;
/** Faces on a home's line; more are counted. */
const ON_LINE = 5;
/** Dyes the homes' cloths take in turn (tokens.css `--dye-1` on). */
const DYES = 6;
/** On the map or in the ground, but not of the colony. */
const OUT = new Set(['stranger', 'buried']);

/** Some people under one name: a home, or those without one. */
export interface Household {
  id: number;
  name: string;
  people: number[];
  needs: number;
  /** A home of someone's own, which a small village shows without its name. */
  own: boolean;
}

/** The homes, those with someone who needs the player first; then the rest of `people` by why
 * they have none. */
export function households(
  homes: readonly HomeView[],
  people: readonly PersonView[],
  walkers: ReadonlyMap<number, WalkerView>,
): Household[] {
  const colony = people.filter((p) => !OUT.has(p.status));
  const here = new Set(colony.map((p) => p.id));
  const dead = (id: number) => walkers.get(id)?.health?.badge === 'dead';
  const needy = (ids: readonly number[]) => ids.filter((id) => walkers.get(id)?.needsYou).length;
  const group = (id: number, name: string, ids: number[], own = false): Household[] =>
    ids.length ? [{ id, name, people: ids, needs: needy(ids), own }] : [];
  const housed = homes.flatMap((h) => {
    const ids = h.people.filter((id) => here.has(id) && !dead(id));
    return group(h.id, h.name, ids, h.name.endsWith("'s home"));
  });
  const placed = new Set(housed.flatMap((h) => h.people));
  const rest = colony.filter((p) => !placed.has(p.id));
  const roofless = rest.filter((p) => !p.taken && !dead(p.id));
  const none = roofless.filter((p) => p.status !== 'outlaw').map((p) => p.id);
  const out = roofless.filter((p) => p.status === 'outlaw').map((p) => p.id);
  const lost = rest.filter((p) => !p.taken && dead(p.id)).map((p) => p.id);
  const taken = rest.filter((p) => p.taken).map((p) => p.id);
  return [
    ...housed.filter((h) => h.needs),
    ...housed.filter((h) => !h.needs),
    ...group(-1, 'No home yet', none),
    ...group(-2, 'Not yet buried', lost),
    ...group(-4, 'Outlawed', out),
    ...group(-3, 'Taken by the Fair Folk', taken),
  ];
}

export class HomesPage implements Folk {
  everyone: readonly PersonView[] = [];
  private walkers = new Map<number, WalkerView>();
  private homes: readonly HomeView[] = [];
  /** The homes' order, taken as the page opens and held while it stays open. */
  private order: number[] = [];
  /** The homes opened in place. */
  private readonly unfolded = new Set<number>();
  private key = '';
  readonly person: (p: PersonView) => void;

  constructor(person: (p: PersonView) => void) {
    this.person = person;
  }

  /** The people changed; in the same valley (`keep`) the homes opened stay open. */
  setPeople(people: readonly PersonView[], keep = false): void {
    this.everyone = people;
    this.key = ''; // drawn again: a face, or who a tap opens, may be new
    if (!keep) this.unfolded.clear();
  }

  snapshot(walkers: readonly WalkerView[], homes: readonly HomeView[] | undefined): void {
    this.walkers = new Map(walkers.map((w) => [w.id, w]));
    if (homes) this.homes = homes;
  }

  /** Who sleeps in the same house as `id`, them among those. */
  mates(id: number): number[] {
    return this.homes.find((h) => h.people.includes(id))?.people ?? [];
  }

  /** Draws the page if it is open (or `open`s it) and what it shows changed; whether it drew. */
  draw(panel: Panel, open = false): boolean {
    if (!open && panel.kind !== 'people') return false;
    const all = households(this.homes, this.everyone, this.walkers);
    if (open) this.order = all.map((h) => h.id);
    // One that came since keeps the place it has among the rest, after those already there.
    const place = (h: Household) => {
      const at = this.order.indexOf(h.id);
      return h.id < 0 ? 1e6 - h.id : at < 0 ? 1e5 : at;
    };
    all.sort((a, b) => place(a) - place(b));
    // What is unfolded is left out: a tap has already shown it.
    const said = all.map((h) => [h.id, h.name, h.people.map((id) => [id, this.word(id)])]);
    const key = JSON.stringify(said);
    if (!open && key === this.key) return false;
    this.key = key;
    panel.showView('people', 'People', this.rows(all));
    return true;
  }

  private rows(all: readonly Household[]): HTMLElement[] {
    const count = all.reduce((n, h) => n + h.people.length, 0);
    if (!count) return [el('p', {}, 'No one has arrived yet.')];
    const homes = all.filter((h) => h.id > 0).length;
    const needs = all.reduce((n, h) => n + h.needs, 0);
    const where = homes ? ` in ${plural(homes, 'home', 'homes')}` : '';
    const top = el('p', { class: 'aside', 'data-testid': 'homes-count' });
    top.append(`${plural(count, 'person', 'people')}${where}. `);
    if (needs) top.append(el('b', {}, `${plural(needs, 'needs', 'need')} you.`));
    if (count <= FACES) {
      const cloths = el('div', { class: 'homes' });
      cloths.append(...all.map((h) => this.cloth(h)));
      return [top, cloths];
    }
    return [top, ...all.map((h) => this.line(h))];
  }

  /** A home as a cloth with every face on it; its name shows where it isn't its people's own. */
  private cloth(h: Household, named = !h.own): HTMLElement {
    const box = el('div', { class: 'home', role: 'group', 'aria-label': h.name });
    box.dataset['home'] = String(h.id);
    box.style.setProperty('--faces', String(Math.min(4, h.people.length)));
    box.style.setProperty('--dye', `var(--dye-${(Math.abs(h.id) % DYES) + 1})`);
    if (named) box.append(el('h3', {}, h.name));
    box.append(...h.people.map((id) => this.tile(id)));
    return box;
  }

  /** What stands under a name: why they need the player, or that they are lost. */
  private word(id: number): string {
    const w = this.walkers.get(id);
    if (this.everyone.find((p) => p.id === id)?.taken) return 'Taken';
    return w?.health?.badge === 'dead' ? 'Dead' : (w?.needsYou ?? '');
  }

  /** One person: a face, the name, and a word when they need the player. A tap opens their page. */
  private tile(id: number): HTMLElement {
    const p = this.everyone.find((x) => x.id === id)!;
    const word = this.word(id);
    const needs = !!this.walkers.get(id)?.needsYou;
    const b = el('button', { type: 'button', class: 'hface', 'data-person': String(id) });
    b.classList.toggle('needs', needs);
    b.classList.toggle('lost', !!word && !needs);
    b.append(face(p, 60), el('b', {}, first(p)));
    if (word) b.append(el('small', {}, word));
    if (needs) b.append(el('span', { class: 'bang', 'aria-hidden': 'true' }, '!'));
    b.setAttribute('aria-label', [p.name, word, needs && 'needs you'].filter(Boolean).join(', '));
    b.addEventListener('click', () => this.person(p));
    return b;
  }

  /** A home as one line: its name, a few small faces and "!", over its people when opened. */
  private line(h: Household): HTMLElement {
    const box = el('div', { class: h.needs ? 'homeline needs' : 'homeline' });
    box.dataset['home'] = String(h.id);
    box.style.setProperty('--dye', `var(--dye-${(Math.abs(h.id) % DYES) + 1})`);
    const said = [h.name, plural(h.people.length, 'person', 'people')];
    if (h.needs) said.push(`${plural(h.needs, 'needs', 'need')} you`);
    const b = el('button', { type: 'button', 'aria-label': said.join(', ') });
    const faces = el('span', { class: 'few', 'aria-hidden': 'true' });
    for (const id of h.people.slice(0, ON_LINE))
      faces.append(
        face(
          this.everyone.find((p) => p.id === id)!,
          30,
        ),
      );
    const more = h.people.length - ON_LINE;
    if (more > 0) faces.append(el('small', {}, `+${more}`));
    b.append(el('b', {}, h.name), faces);
    if (h.needs) b.append(el('span', { class: 'bang', 'aria-hidden': 'true' }, '!'));
    const inside = this.cloth(h, false);
    const show = () => {
      inside.hidden = !this.unfolded.has(h.id);
      b.setAttribute('aria-expanded', String(this.unfolded.has(h.id)));
    };
    b.addEventListener('click', () => {
      if (!this.unfolded.delete(h.id)) this.unfolded.add(h.id);
      show();
    });
    show();
    box.append(b, inside);
    return box;
  }
}
