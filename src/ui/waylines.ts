// Roads and lanes on the Building page (P5.10, 6D): what their names unfold, in the worker's words.
// No Send back: a road only follows feet (Morgan, 2026-10-25). No tile (V-041).
import type { BuildView } from '../worker/index.ts';
import { el } from './dom.ts';
import { underRow } from './feltrows.ts';

type Way = BuildView['roads']['roads'][number];

/** "Laying, 3 of 9 tiles." or "Laid." */
const laidWords = (r: Way): string =>
  r.state === 'built' ? 'Laid.' : `Laying, ${r.done} of ${r.tiles} tiles.`;

/** "5 stretches laid in all, 31 tiles." */
const laidAll = (laid: readonly Way[], what: string): string =>
  `${laid.length} ${what} laid in all, ${laid.reduce((n, r) => n + r.tiles, 0)} tiles.`;

/** "Road, 4 tiles: the cottage to the pasture. Laid." with why? to the line that planned it; a
 * lane runs off the way it leaves ("off the road from the green to the well, to ..."). */
function wayLine(what: string, r: Way, words: string, line?: number): HTMLElement {
  const p = el('p', { 'data-testid': `build-${what === 'Road' ? 'road' : 'way'}` });
  const where = r.kind === 'lane' ? `off ${r.from}, to ${r.to}` : `${r.from} to ${r.to}`;
  p.append(`${what}, ${r.tiles} tiles: `, el('b', {}, where), `. ${words}`);
  if (line)
    p.append(' ', el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?'));
  return p;
}

/** The most worn way not yet laid, the stone a stretch takes, the stretch being laid with why, the
 * High Street (6D) and the latest laid. */
export function roadPlans(all: BuildView): HTMLElement[] {
  const view = all.roads;
  const need = view.worn ? `Most worn way not yet laid: ${view.worn}. ` : '';
  const rows: HTMLElement[] = [
    el('p', { 'data-testid': 'build-road-need' }, `${need}${view.stone}`),
  ];
  const roads = view.roads.filter((r) => !r.kind);
  for (const r of roads.filter((r) => r.state === 'plan'))
    rows.push(wayLine('Road', r, laidWords(r)), el('p', { class: 'aside' }, `Why here: ${r.why}.`));
  for (const r of view.roads.filter((r) => r.kind === 'high'))
    rows.push(wayLine('High Street', r, laidWords(r), r.line));
  const laid = roads.filter((r) => r.state === 'built');
  for (const r of laid.slice(-2)) rows.push(wayLine('Road', r, 'Laid.'));
  if (laid.length > 2) rows.push(el('p', { class: 'muted' }, laidAll(laid, 'stretches')));
  if (!view.roads.length) rows.push(el('p', { class: 'muted' }, 'No road is planned.'));
  return [...rows, ...underRow(all, 'road')];
}

/** The stone a lane takes and each lane with the line that planned it. */
export function lanePlans(
  view: BuildView,
  { stone }: NonNullable<BuildView['lanes']>,
): HTMLElement[] {
  const rows: HTMLElement[] = [el('p', { 'data-testid': 'build-lane-need' }, stone)];
  const lanes = view.roads.roads.filter((r) => r.kind === 'lane');
  const laid = lanes.filter((r) => r.state === 'built');
  for (const r of [...lanes.filter((r) => r.state !== 'built'), ...laid.slice(-2)])
    rows.push(wayLine('Lane', r, laidWords(r), r.line));
  if (laid.length > 2) rows.push(el('p', { class: 'muted' }, laidAll(laid, 'lanes')));
  return rows;
}
