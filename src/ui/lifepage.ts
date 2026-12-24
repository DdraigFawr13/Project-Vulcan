// A life told (Phase 8P Slice 6, docs/SOMEONE_TO_FOLLOW.md "The life"): how someone came, then each
// season's weightiest moments down a cord, each with its "why?". A page of its own for the living and
// for those gone without one; part of the page of the dead and the taken. When the one followed is
// lost it opens by itself, with whom to follow next. Every word is the worker's `LifeView`.
import type { LifeView, NextView, PersonView, ToWorker } from '../worker/index.ts';
import { el, whyButton } from './dom.ts';
import type { Follow } from './follow.ts';
import { face } from './folkfigure.ts';
import type { Panel } from './panel.ts';
import { they } from './person.ts';
import { bigFace, topRow } from './persontop.ts';

/** The life's rows under their heading. */
export function lifeRows(life: LifeView): HTMLElement[] {
  const came = el('p', { class: 'lifecame', 'data-line': String(life.opening.why) });
  came.append(`${life.opening.text} `, whyButton(life.opening.why));
  const box = el('div', { class: 'ownledger', 'data-testid': 'life' });
  for (const s of life.seasons) {
    box.append(el('h4', { class: 'dayhead' }, s.title));
    for (const m of s.told) {
      const row = el('div', { class: 'sewnline', 'data-line': String(m.why) });
      const text = el('p', {}, el('b', {}, m.day));
      text.append(` ${m.text} `, whyButton(m.why));
      row.append(el('span', { class: 'at', 'aria-hidden': 'true' }, el('i')), text);
      box.append(row);
    }
  }
  if (!life.seasons.length)
    box.append(
      el(
        'p',
        { class: 'muted' },
        `Nothing has happened to ${they(life).them} yet that folk would tell.`,
      ),
    );
  return [el('h3', { class: 'seamed' }, `${they(life).Their} life`), came, box];
}

/** Who was picked, where the strips stood. */
function nowRow(p: PersonView): HTMLElement {
  const now = el('div', { class: 'aims', 'data-testid': 'follows', tabindex: '-1' });
  now.append(
    el('h4', {}, `You follow ${p.name} now`),
    el('p', {}, `${they(p).Their} news comes first, and ${they(p).they} stands first in the row.`),
  );
  return now;
}

/** People to follow, a strip each: their face, their name and why them. One tapped, the strips give
 * way to who it was; `nobody` adds a strip for no one. */
export function followRows(
  list: readonly NextView[],
  words: { head: string; body: string },
  act: {
    person(id: number): PersonView | undefined;
    pick(id: number): void;
    nobody?(): void;
  },
): HTMLElement {
  const box = el('div', { class: 'aims comes', 'data-testid': 'comes' });
  box.append(el('h4', {}, words.head), el('p', {}, words.body));
  const strip = (attrs: Record<string, string>, name: string, says: string, p?: PersonView) => {
    const b = el('button', { type: 'button', class: 'cardplate', ...attrs });
    const said = el('span', { class: 'choicewords' });
    said.append(el('b', {}, name));
    if (says) said.append(el('small', {}, says));
    b.append(...(p ? [face(p, 52)] : []), said);
    return b;
  };
  for (const n of list) {
    const p = act.person(n.person);
    if (!p) continue;
    const b = strip({ 'data-follow': String(p.id) }, p.name, n.text, p);
    b.addEventListener('click', () => {
      act.pick(p.id);
      const now = nowRow(p);
      box.replaceWith(now);
      now.focus();
    });
    const row = el('div', { class: 'aim', 'data-line': String(n.why) });
    row.append(b, ...(n.why ? [whyButton(n.why)] : []));
    box.append(row);
  }
  if (act.nobody) {
    const b = strip({ 'data-testid': 'follow-nobody' }, 'Follow nobody for now', '');
    b.addEventListener('click', () => act.nobody!());
    box.append(b);
  }
  return box;
}

export interface LifeDeps {
  panel: Panel;
  send(message: ToWorker): void;
  person(id: number): PersonView | undefined;
  /** Opens a person's own page. */
  open(p: PersonView): void;
  /** A page of no one's opened. */
  opened(): void;
  /** A life came that a person's page may show. */
  came(): void;
}

export class LifePages {
  /** The lives asked for so far; none for someone with none to tell. */
  private readonly lives = new Map<number, LifeView | undefined>();
  /** Whose life was asked for as a page of its own. */
  private asked: number | undefined;
  /** Whose life opened because they were followed: whom to follow next stands under it. */
  private ended: number | undefined;
  /** Who was picked there. */
  private picked: number | undefined;
  private readonly follow: Follow;
  private readonly deps: LifeDeps;

  constructor(follow: Follow, deps: LifeDeps) {
    this.follow = follow;
    this.deps = deps;
  }

  /** A world began or loaded. */
  reset(): void {
    this.lives.clear();
    [this.asked, this.ended, this.picked] = [undefined, undefined, undefined];
  }

  /** Asks for the life on the page of one dead or taken, afresh as it opens. */
  ask(id: number): void {
    this.asked = undefined;
    this.deps.send({ type: 'life', person: id });
  }

  /** Opens `id`'s life as a page of its own. */
  show(id: number): void {
    this.ask(id);
    this.asked = id;
  }

  /** Another page opened, or none is up: an answer on its way opens nothing. */
  leave(): void {
    this.asked = undefined;
  }

  /** The one followed is lost: their life opens, once, with whom to follow next. */
  end(): void {
    const id = this.follow.id!;
    const p = this.deps.person(id);
    this.follow.read(p);
    [this.ended, this.picked] = [id, undefined];
    if (p) this.deps.open(p);
    else this.show(id);
  }

  /** The worker's answer. */
  arrived({ person: id, life }: { person: number; life: LifeView | undefined }): void {
    this.lives.set(id, life);
    if (this.asked !== id) return this.deps.came();
    this.asked = undefined;
    if (life) this.draw(life);
  }

  /** What the page of one dead or taken shows of their life, for telling when that changes. */
  key = (id: number): string => JSON.stringify([this.lives.get(id), this.ended === id]);

  /** The life on the page of one dead or taken, and whom to follow next if they were followed. */
  rows = (id: number): HTMLElement[] => {
    const life = this.lives.get(id);
    return life ? [...lifeRows(life), ...this.next(life)] : [];
  };

  private next(life: LifeView): HTMLElement[] {
    if (this.ended !== life.person) return [];
    const { they: she } = they(life);
    const { panel, person } = this.deps;
    if (this.picked !== undefined) {
      const now = this.follow.id === this.picked ? person(this.picked) : undefined;
      return now ? [nowRow(now)] : [];
    }
    const taken = person(life.person)?.taken;
    const some = !!life.next?.length;
    const body = taken
      ? `You still follow ${life.name}, in case ${she} comes home. Or follow someone ${she} leaves behind.`
      : some
        ? `Follow someone ${she} leaves behind.`
        : `${life.name} leaves nobody close. You can follow anyone from their own page.`;
    return [
      followRows(
        life.next ?? [],
        { head: 'Who comes next?', body },
        {
          person,
          pick: (id) => (this.follow.set(id), (this.picked = id)),
          nobody: () => {
            this.follow.set(undefined);
            this.ended = undefined;
            panel.close();
          },
        },
      ),
    ];
  }

  private draw(life: LifeView): void {
    const { panel, person, open } = this.deps;
    const p = person(life.person);
    const [head, came, ...rest] = lifeRows(life);
    const rows = p ? [topRow(bigFace(p, undefined, 96), [came!])] : [came!];
    rows.push(...rest, ...this.next(life));
    if (p) {
      const back = el('button', { type: 'button', 'data-testid': 'life-back' });
      back.append(`Back to ${life.name}`);
      back.addEventListener('click', () => open(p));
      const foot = el('div', { class: 'row recapfoot' });
      foot.append(back);
      rows.push(foot);
    }
    panel.showView('life', life.name, rows, { sub: head!.textContent! });
    this.deps.opened();
  }
}
