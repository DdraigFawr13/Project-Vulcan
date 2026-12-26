// The Build sheet's Caves row (P8 Slice 7, V-434 q3): the miners' order on a thread of two beads,
// Leave open and Wall up, for every cave with something in it; its name unfolds each cave, what
// walling takes and what the order means. Nothing here picks a cave or a miner (V-041).
import { content } from '../content/index.ts';
import type { BuildView } from '../worker/index.ts';
import { el } from './dom.ts';
import { foldName } from './stock.ts';
import { thread, threadHeads } from './thread.ts';

/** The row, or nothing until a cave is open; `sent` is an order not yet in the snapshot. */
export function caveRows(
  view: BuildView['caves'],
  open: Set<string>,
  sent: string | undefined,
  order: (id: string) => void,
): HTMLElement[] {
  if (!view) return [];
  const { name, settings, about } = content.below.row;
  const row = el('div', { class: 'trow', 'data-testid': 'build-caves' });
  const more = el('div', { class: 'tmore' });
  for (const d of view.dens) {
    const line = el('p', { 'data-testid': 'build-cave' });
    line.append(el('b', {}, d.text), `. ${d.state}.`);
    more.append(line);
  }
  if (view.need) more.append(el('p', { 'data-testid': 'build-cave-need' }, view.need));
  more.append(el('p', { class: 'aside' }, about));
  const fold = foldName(name, open, 'caves', more);
  fold.append(el('small', view.look ? { class: 'look' } : {}, view.now));
  const on = settings.findIndex((s) => s.id === (sent ?? view.order));
  const stops = settings.map((s) => ({ name: `${name}: ${s.name}` }));
  const lever = el('div', { class: 'cavelever' });
  lever.append(
    threadHeads(settings.map((s) => s.name)),
    thread(name, stops, on, (i) => order(settings[i]!.id)),
  );
  row.append(fold, lever, more);
  return [row];
}
