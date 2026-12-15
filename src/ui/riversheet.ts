// The River sheet (6F Slice 8, V-306): opened by the river plate on the bar or the weather words by
// the clock, at any speed and while paused. Now, crossing, rain and when it falls; the last days
// as bars with lines where wading stops and where it leaves its banks; the highest flood and its
// line; the works on the river; the sky reader's warning and the newest river line, with why?.
// Read only: every word and number is the worker's `RiverView` (GAME-02), and nothing here is a
// lever (V-041).
import type { LedgerLine, RiverView } from '../worker/index.ts';
import { el } from './dom.ts';

function facts(rows: readonly [string, string][]): HTMLElement {
  const dl = el('dl', { class: 'kv' });
  for (const [k, v] of rows) dl.append(el('dt', {}, k), el('dd', {}, v));
  return dl;
}

/** The bars: one a day, oldest at the left, red where too deep to wade, scaled so the bank's
 * line sits near the top unless the river went higher. */
function bars(view: RiverView): HTMLElement[] {
  const top = Math.max(Math.round(view.bank * 1.15), ...view.days.map((d) => d.cm));
  const pct = (cm: number) => `${Math.round((cm * 100) / top)}%`;
  const strip = el('div', { class: 'rstrip', 'data-testid': 'river-days', 'aria-hidden': 'true' });
  strip.style.setProperty('--wade', pct(view.spate));
  strip.style.setProperty('--bank', pct(view.bank));
  for (const d of view.days) {
    const bar = el('i', d.deep ? { class: 'deep' } : {});
    bar.style.height = pct(d.cm);
    strip.append(bar);
  }
  const days = view.days.length;
  const key = el('div', { class: 'rstripkey' });
  key.append(el('span', {}, `${days} days ago`), el('span', {}, 'today'));
  return [
    el('h4', {}, `The last ${days} days`),
    strip,
    key,
    el(
      'p',
      { class: 'aside' },
      'Red: too deep to wade. Dashes: wading stops. Dots: over its banks.',
    ),
  ];
}

export function riverRows(
  view: RiverView,
  lineRow: (line: LedgerLine) => HTMLElement,
): HTMLElement[] {
  const rows: HTMLElement[] = [facts(view.rows), ...bars(view), facts(view.after)];
  if (view.called) rows.push(el('h4', {}, 'Called today'), lineRow(view.called));
  if (view.sky) rows.push(el('h4', {}, 'The sky'), lineRow(view.sky));
  if (view.newest) rows.push(el('h4', {}, 'The newest river line'), lineRow(view.newest));
  return rows;
}
