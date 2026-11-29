// Under a Build sheet row (6D Slice 8, V-260, mock-up q1, q2 and q7): the moot's pick for the
// season, each Felt note (what colonists put up with, how much, the mark that brings a work, and a
// thin ink bar to it) and the works it brought, each with why?. Words only from the worker's
// `BuildView` (GAME-02); nothing here builds or picks a tile or a person (V-041): a strain is
// answered with the row's 1 to 4.
import type { BuildView } from '../worker/index.ts';
import { el } from './dom.ts';

const why = (line: number): HTMLElement =>
  el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?');

/** A Felt note: the words, then the bar (the mark half way; the words say the same). */
function feltNote(f: BuildView['felt'][number]): HTMLElement {
  const box = el('div', { class: 'felt', 'data-testid': 'build-felt' });
  const say = el('p', {}, `${f.what}: `);
  say.append(el('b', {}, f.count), `. ${f.mark}.`);
  const last = f.cites.at(-1);
  if (last) say.append(' ', why(last));
  const bar = el('div', { class: 'feltbar', 'aria-hidden': 'true' });
  const fill = el('span', { class: 'fill' });
  fill.style.width = `${f.fill}%`;
  bar.append(fill, el('span', { class: 'mk' }));
  box.append(el('span', { class: 'felthead' }, 'Felt'), say, bar);
  return box;
}

/** What goes under row `row`: the moot's pick, the Felt notes, then their works. */
export function underRow(view: BuildView, row: string): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const s of view.slack.filter((s) => s.row === row)) {
    const p = el('p', { class: 'aside', 'data-testid': 'build-slack' }, `${s.words} `);
    p.append(why(s.line));
    out.push(p);
  }
  out.push(...view.felt.filter((f) => f.row === row).map(feltNote));
  for (const w of view.works.filter((w) => w.row === row)) {
    const p = el('p', { 'data-testid': 'build-work' }, el('b', {}, w.name));
    p.append(`, ${w.words} `, why(w.line));
    out.push(p);
  }
  if (row === 'house' && !view.felt.length)
    out.push(
      el(
        'p',
        { class: 'muted' },
        'Nothing is felt yet: a strain shows here, under the row that answers it, once it is half way to its mark.',
      ),
    );
  return out;
}
