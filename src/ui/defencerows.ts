// The Build sheet's Defences row (P8 Slice 3 part 2, V-378 q5, V-385): one row, 1 to 4 like the
// others; under it each work the colony asked, standing or planned, with why it was asked and
// Show (to look at it on the map, not to choose it), what it would put up next and why, and
// tonight's guard. The colony chooses the place (V-049); nothing here picks a tile or a person.
import type { BuildView } from '../worker/index.ts';
import { el } from './dom.ts';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The Defences row's lines under its stepper `level`. */
export function defenceRows(
  view: BuildView['defence'],
  level: HTMLElement,
  focus: (x: number, y: number) => void,
): HTMLElement[] {
  const rows = [level];
  for (const w of view.works) {
    const line = el('p', { 'data-testid': 'build-defence-work' });
    line.append(el('b', {}, cap(w.name)), w.state === 'built' ? ': standing. ' : ': planned. ');
    const show = el('button', { type: 'button', class: 'link' }, 'Show');
    show.addEventListener('click', () => focus(w.x, w.y));
    line.append(show);
    rows.push(line);
    if (w.why) rows.push(el('p', { class: 'aside' }, `Why: ${w.why}.`));
  }
  if (view.next) rows.push(el('p', { 'data-testid': 'build-defence-next' }, `Next: ${view.next}`));
  if (view.guard) rows.push(el('p', { class: 'aside' }, view.guard));
  return rows;
}
