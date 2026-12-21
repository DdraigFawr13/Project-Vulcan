// Lines of the Build sheet (P3.7, P5.10, 6D): a house plan, a field, a road or lane, in the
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

type Way = BuildView['roads']['roads'][number];

/** "Laying, 3 of 9 tiles." or "Laid." */
export const laidWords = (r: Way): string =>
  r.state === 'built' ? 'Laid.' : `Laying, ${r.done} of ${r.tiles} tiles.`;

/** "5 stretches laid in all, 31 tiles." */
export const laidAll = (laid: readonly Way[], what: string): string =>
  `${laid.length} ${what} laid in all, ${laid.reduce((n, r) => n + r.tiles, 0)} tiles.`;

/** "Road, 4 tiles: the cottage to the pasture. Laid." with why? to the line that planned it; a
 * lane runs off the way it leaves ("off the road from the green to the well, to ..."). */
export function wayLine(what: string, r: Way, words: string, line?: number): HTMLElement {
  const p = el('p', { 'data-testid': `build-${what === 'Road' ? 'road' : 'way'}` });
  const where = r.kind === 'lane' ? `off ${r.from}, to ${r.to}` : `${r.from} to ${r.to}`;
  p.append(`${what}, ${r.tiles} tiles: `, el('b', {}, where), `. ${words}`);
  if (line)
    p.append(' ', el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?'));
  return p;
}
