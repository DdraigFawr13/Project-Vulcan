// The arrival screen (P2.1, drawn anew in 8U Slice 6): before play, under a strip of the valley, a
// row for each of the five who came, who can build and cook, and where the band stopped the cart (the green) and why. Arrive closes it on the paused
// valley; Look elsewhere, offered once, has the band take the cart to its second choice (V-083).
// Shows the worker's views; decides nothing.
import type { PersonView } from '../worker/index.ts';
import { el } from './dom.ts';
import { personCard } from './person.ts';

export interface ArrivalView {
  place: string;
  date: string;
  people: readonly PersonView[];
  /** The line saying where the cart stopped and why, and whether it may still be sent back. */
  green: { text: string; again: boolean } | undefined;
}

export function showArrival(
  parent: HTMLElement,
  { place, date, people, green }: ArrivalView,
  arrive: () => void,
  lookAgain: () => void,
): void {
  const root = el('div', { class: 'arrival', 'data-testid': 'arrival' });
  const page = el('div', { class: 'hung' });
  const head = el('div', { class: 'ahead' });
  head.append(
    el('h2', {}, `${people.length === 5 ? 'Five' : people.length} come to the valley`),
    el('p', {}, `${place} · ${date}`),
  );
  const cards = el('div', { class: 'cards' });
  for (const p of people) cards.append(personCard(p));
  const more = el('div', { class: 'more', 'aria-hidden': 'true' });
  more.append(el('span', {}, `Scroll for all ${people.length} ▾`));
  // The hint shows while some of the last row is out of view.
  const seen = () => {
    more.hidden = cards.scrollTop + cards.clientHeight >= cards.scrollHeight - 8;
  };
  cards.addEventListener('scroll', seen);
  cards.addEventListener('toggle', seen, true); // a row's own event does not bubble
  const foot = el('div', { class: 'afoot' });
  const go = el(
    'button',
    { type: 'button', class: 'big primary', 'data-testid': 'arrive' },
    'Arrive',
  );
  go.addEventListener('click', () => {
    root.remove();
    arrive();
  });
  if (green) foot.append(el('p', { class: 'where', 'data-testid': 'green-line' }, green.text));
  const buttons = el('div', { class: 'ago' });
  if (green?.again) {
    const look = el('button', { type: 'button', class: 'big', 'data-testid': 'look-again' });
    look.append('Look elsewhere', el('small', {}, 'another spot, once'));
    look.addEventListener('click', () => {
      root.remove();
      lookAgain();
    });
    buttons.append(look);
  }
  buttons.append(go);
  foot.append(buttons);
  page.append(head, cards, more, foot);
  root.append(page);
  parent.append(root);
  requestAnimationFrame(seen);
}
