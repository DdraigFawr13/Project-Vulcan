// Ties, the page a person opens on (8U Slice 5, docs/FIRELIT_CLOTH.md): their face in the middle, a
// cord to each of their family, teachers, pupils and housemates, and under each face what ties them,
// with "why?". A tap on a face opens that person's page. Every word is the worker's (`TieView`).
import type { PersonView, TieView, WalkerView } from '../worker/index.ts';
import { first } from './bywork.ts';
import { bowed, cords, type Cord } from './cords.ts';
import { el, whyButton } from './dom.ts';
import { face } from './folkfigure.ts';
import { whoLine } from './person.ts';
import { bigFace } from './persontop.ts';

/** The village as a person's page needs it: homes.ts holds it. */
export interface Folk {
  /** Everyone with a page: the living, the dead and the taken. */
  readonly everyone: readonly PersonView[];
  /** Who sleeps in the same house. */
  mates(id: number): number[];
  /** Opens a person's page. */
  person(p: PersonView): void;
}

/** So many ties hang on cords; the rest are listed under them. */
const ON_CORDS = 6;
/** A bigger house than this (the hall) ties nobody; the Home line names who sleeps there. */
const HOUSE = 5;

export type Tie = Omit<TieView, 'kind'> & { kind: TieView['kind'] | 'home' };

/** `id`'s ties, family first, then teaching, then whoever shares a small house and has no other. */
export function tiesOf(id: number, w: WalkerView | undefined, folk: Folk): Tie[] {
  const ties: Tie[] = [...(w?.ties ?? [])].sort(
    (a, b) => Number(a.kind === 'taught') - Number(b.kind === 'taught'),
  );
  const mates = folk.mates(id).filter((m) => m !== id);
  if (mates.length <= HOUSE)
    for (const m of mates) {
      const p = folk.everyone.find((x) => x.id === m);
      if (p && !ties.some((t) => t.id === m))
        ties.push({
          id: m,
          name: p.name,
          kind: 'home',
          said: [{ text: 'Sleeps in the same house.' }],
        });
    }
  return ties;
}

const lost = (p: PersonView | undefined): boolean =>
  !!p && (!!p.taken || p.status === 'dead' || p.status === 'buried');

/** A tie's face over their name, a button to their page; one who left has an empty ring. */
export function tieFace(t: Tie, folk: Folk, size: number): HTMLElement {
  const p = folk.everyone.find((x) => x.id === t.id);
  if (!p) {
    const left = el('span', { class: 'tieface' }, el('i', { class: 'noface' }));
    left.append(el('b', {}, first(t)));
    return left;
  }
  const b = el('button', { type: 'button', class: 'tieface', 'data-person': String(t.id) });
  b.classList.toggle('lost', lost(p));
  const gone = p.taken ? ', taken' : lost(p) ? ', dead' : '';
  b.setAttribute('aria-label', `${p.name}${gone}`);
  b.append(face(p, size), el('b', {}, `${first(p)}${gone === ', dead' ? ' †' : ''}`));
  b.addEventListener('click', () => folk.person(p));
  return b;
}

function tieBox(t: Tie, folk: Folk, size: number): HTMLElement {
  const box = el('div', { class: 'tie', 'data-testid': 'tie', 'data-kind': t.kind });
  const said = el('div');
  for (const s of t.said) {
    const p = el('p', {}, `${s.text} `);
    if (s.why) p.append(whyButton(s.why));
    said.append(p);
  }
  box.append(tieFace(t, folk, size), said);
  return box;
}

/** What the page shows, so it is drawn again only when that changes. */
export const tiesKey = (p: PersonView, w: WalkerView | undefined, folk: Folk): string =>
  JSON.stringify([
    tiesOf(p.id, w, folk).map((t) => [t, folk.everyone.find((x) => x.id === t.id)?.status]),
    w?.childhood,
  ]);

export function tiesRows(p: PersonView, w: WalkerView | undefined, folk: Folk): HTMLElement[] {
  const ties = tiesOf(p.id, w, folk);
  // The chains open across the whole width, under the web.
  const web = el('div', { class: 'ties', 'data-testid': 'ties', 'data-chains': '' });
  const me = bigFace(p, w, 116);
  const sides = [el('div', { class: 'side' }), el('div', { class: 'side right' })];
  const hung: Cord[] = [];
  // Each goes to the side with less on it, so the two stay about as long.
  const long = [0, 0];
  for (const t of ties.slice(0, ON_CORDS)) {
    const box = tieBox(t, folk, 76);
    const side = long[1]! < long[0]! ? 1 : 0;
    sides[side]!.append(box);
    long[side]! += 2 + t.said.length;
    hung.push({
      from: me,
      to: box.querySelector('canvas, .noface')!,
      kind: t.kind,
    });
  }
  web.append(sides[0]!, me, sides[1]!);
  cords(web, hung, bowed);
  const rows: HTMLElement[] = [web];
  if (!ties.length) rows.push(el('p', { class: 'muted' }, `${first(p)} has no ties here yet.`));
  const more = ties.slice(ON_CORDS);
  if (more.length) {
    const list = el('div', { class: 'moreties', 'data-chains': '' });
    list.append(...more.map((t) => tieBox(t, folk, 44)));
    rows.push(list);
  }
  if (w?.childhood) rows.push(el('p', {}, w.childhood));
  return [...rows, el('p', { class: 'aside', 'data-testid': 'who' }, whoLine(p, true))];
}
