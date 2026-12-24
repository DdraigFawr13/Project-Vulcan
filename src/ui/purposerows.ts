// The promise and the season's aim (Phase 8P Slice 5, V-418): at the head of the Moot, and the aims
// alone under the frieze of a season's recap. Backing an aim is a tap on its strip; it moves its
// levers at once and is let go on the Moot. Every word is the worker's `PurposeView`.
import type { PurposeView } from '../worker/index.ts';
import { el, whyButton } from './dom.ts';

export interface PurposeActions {
  /** `backAim {aim}`. */
  back(aim: string): void;
  /** `dropAim {}`. */
  drop(): void;
}

/** The dyes of the strips, in order, as a decision card's. */
const DYES = [7, 2, 4] as const;

const head = (text: string, test: string): HTMLElement =>
  el('h3', { class: 'askhead', 'data-testid': test }, text);

/** Name, who or when, and "why?", as an ask has them. */
function who(name: string, about: string, line: number): HTMLElement {
  const p = el('p', { class: 'askwho' });
  p.append(el('b', {}, name), el('i', {}, ` · ${about} `), whyButton(line));
  return p;
}

/** The aims on offer: a strip each, its picture, its name over why it is asked and what it moves. */
export function offerRows(
  offers: NonNullable<PurposeView['offers']>,
  back: (aim: string) => void,
): HTMLElement {
  const box = el('div', { class: 'aims', 'data-testid': 'aims' });
  box.append(el('h4', {}, offers.head), el('p', {}, offers.body));
  offers.list.forEach((o, i) => {
    const b = el('button', { type: 'button', class: 'cardplate', 'data-testid': `aim-${o.id}` });
    b.style.setProperty('--dye', `var(--dye-${DYES[i % DYES.length]!})`);
    const patch = el('span', { class: 'choicepic', 'aria-hidden': 'true' });
    patch.style.setProperty('--picture', `url('/art/ui/${o.art}.png')`);
    const words = el('span', { class: 'choicewords' });
    words.append(el('b', {}, o.name), el('small', {}, o.says));
    b.append(patch, words);
    b.addEventListener('click', () => back(o.id));
    const row = el('div', { class: 'aim', 'data-aim': o.id, 'data-line': String(o.why) });
    row.append(b, whyButton(o.why));
    box.append(row);
  });
  return box;
}

/** The recap's aims; one tapped, they give way to what was backed. */
export function recapAims(
  offers: NonNullable<PurposeView['offers']>,
  back: (aim: string) => void,
): HTMLElement {
  const rows = offerRows(offers, (id) => {
    back(id);
    const { name, says } = offers.list.find((o) => o.id === id)!;
    const box = el('div', { class: 'aims', 'data-testid': 'aim-backed', tabindex: '-1' });
    box.append(
      el('h4', {}, `Backed: ${name}`),
      el('p', {}, says),
      el('p', { class: 'aside' }, 'How it goes, and letting it go, are on the Moot page.'),
    );
    rows.replaceWith(box);
    box.focus();
  });
  return rows;
}

/** Takes from a recap's `aims` those no longer on offer (its page may stay up while time runs). */
export function keepAims(aims: HTMLElement, offers: PurposeView['offers']): void {
  const on = new Set(offers?.list.map((o) => o.id));
  for (const row of aims.querySelectorAll<HTMLElement>('[data-aim]'))
    if (!on.has(row.dataset['aim']!)) row.remove();
  if (!on.size) aims.remove();
}

/** The head of the Moot: the promise, then the aim taken or those on offer. */
export function purposeRows(view: PurposeView, act: PurposeActions): HTMLElement[] {
  const rows: HTMLElement[] = [];
  const { promise, aim, offers } = view;
  if (promise) {
    const box = el('div', { class: 'ask', 'data-testid': 'promise' });
    box.append(
      who(promise.name, promise.asked, promise.why),
      el('p', { class: promise.broken ? 'asksays warn' : 'asksays' }, promise.so),
      el('p', { class: 'aside' }, promise.note),
    );
    rows.push(head('What we promised', 'promise-head'), box);
  }
  if (aim) {
    const box = el('div', { class: 'ask', 'data-testid': 'aim' });
    const drop = el('button', { type: 'button', class: 'word', 'data-testid': 'aim-drop' });
    drop.append('Let it go');
    drop.addEventListener('click', () => act.drop());
    const row = el('div', { class: 'askbtns' });
    row.append(drop);
    box.append(
      who(aim.name, aim.since, aim.why),
      el('p', { class: 'asksays' }, aim.now),
      el('p', { class: 'aside' }, aim.back),
      row,
    );
    rows.push(head('This season’s aim', 'aim-head'), box);
  } else if (offers) rows.push(offerRows(offers, (id) => act.back(id)));
  return rows;
}
