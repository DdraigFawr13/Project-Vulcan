// The Militia law's "When the bell rings" block on the Laws sheet (P8 Slice 3, V-378 q4): the
// safe place as 44 px buttons, each to their home first, then the places that could hold the rest,
// biggest first; what the one named holds and where the overflow goes, and the child line. A lever,
// never an order: it applies at once while paused and shows as sent until the snapshot carries it.
import type { BellView } from '../worker/index.ts';
import { el } from './dom.ts';

export function bellRows(
  view: BellView | undefined,
  sent: number | undefined,
  pick: (house: number) => void,
): HTMLElement[] {
  if (!view) return [];
  const on = sent ?? view.safe;
  const row = el('div', { class: 'row', role: 'group', 'aria-label': 'Where everyone goes' });
  const choices = [
    { id: 0, name: view.home },
    ...view.places.map((p) => ({ id: p.id, name: `The ${p.name}` })),
  ];
  for (const c of choices) {
    const b = el(
      'button',
      {
        type: 'button',
        'aria-pressed': String(c.id === on),
        ...(c.id === on && { class: 'solid' }),
        'data-safe': String(c.id),
      },
      c.name,
    );
    b.addEventListener('click', () => c.id !== on && pick(c.id));
    row.append(b);
  }
  return [
    el('h4', { 'data-testid': 'bell-head' }, view.head),
    el('p', { class: 'aside' }, view.goes),
    row,
    ...(view.note ? [el('p', { class: 'aside', 'data-testid': 'bell-note' }, view.note)] : []),
    el('p', { class: 'aside' }, view.child),
  ];
}
