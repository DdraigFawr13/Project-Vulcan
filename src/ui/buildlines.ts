// Lines of the Build sheet (P3.7, P5.10, 6D): a house plan, a field, Send back, in the
// worker's words. Split from build.ts (6D Slice 8) to keep files under 400 lines.
import type { BuildRow, BuildView } from '../worker/index.ts';
import { el } from './dom.ts';

export type BuildKind =
  | 'house'
  | 'field'
  | 'smithy'
  | 'pasture'
  | 'road'
  | 'tavern'
  | 'school'
  | 'hall'
  | 'lane'
  | 'market'
  | 'work'
  | 'defence';
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** "Cottage, 4 beds, west of the green: planned. 0 of 75 stone and 0 of 20 logs here." */
export function planLine(h: BuildRow): HTMLElement {
  const p = el('p', { 'data-testid': 'build-plan' });
  p.append(el('b', {}, cap(h.name)), `, ${h.beds} beds, ${h.dir} of the green: `);
  if (h.state === 'built') return (p.append('built.'), p);
  const mats = h.mats.map((m) => `${m.have} of ${m.cost} ${m.good}`).join(' and ');
  p.append(`planned.${mats ? ` ${mats} here.` : ''}`);
  return p;
}

/** "Barley field, 36 tiles, east of the green: planned." */
export function fieldLine(f: BuildView['fields'][number]): HTMLElement {
  const p = el('p', { 'data-testid': 'build-field' });
  p.append(el('b', {}, f.name), `, ${f.tiles} tiles, ${f.dir} of the green: ${f.words}.`);
  return p;
}

/** Send back, on a row of its own; `sending` until the snapshot shows it gone. */
export function backRow(test: string, sending: boolean, back: () => void): HTMLElement {
  const label = sending ? 'Sending back…' : 'Send back';
  const button = el('button', { type: 'button', 'data-testid': test }, label);
  button.disabled = sending;
  button.addEventListener('click', back);
  return el('div', { class: 'row' }, button);
}
