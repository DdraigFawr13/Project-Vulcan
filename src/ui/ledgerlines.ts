// Ledger lines sewn on a cord (8U Slice 5, docs/FIRELIT_CLOTH.md): newest first under the day they
// fell on, each with the face of whoever it is about (or a bead), its hour, its words, the choice it
// came of and "why?". A person's Memory page and the book's Ledger share it.
import type { LedgerLine, PersonView } from '../worker/index.ts';
import { el, whyButton } from './dom.ts';
import { face } from './folkfigure.ts';
import { giftMark } from './giftmarks.ts';

const pad = (n: number) => String(n).padStart(2, '0');

/** "4 Thawmonth", the day a line fell on; its year too when `year` isn't the line's. */
export const dayOf = ({ clock: c }: LedgerLine, year: number): string =>
  `${c.day} ${c.monthName}${c.year === year ? '' : `, year ${c.year}`}`;

/** One line; `whose` names the person whose face it wears, if any. */
export function sewnLine(line: LedgerLine, whose: PersonView | undefined): HTMLElement {
  const row = el('div', { class: 'sewnline', 'data-line': String(line.id) });
  const at = el('span', { class: 'at', 'aria-hidden': 'true' });
  at.append(whose ? face(whose, 38) : el('i'));
  const text = el('p', {}, el('b', {}, `${pad(line.clock.hour)}:${pad(line.clock.minute)}`));
  text.append(' ');
  if (line.mark) text.append(giftMark(line.mark));
  text.append(line.text, ' ');
  if (line.chose) text.append(el('i', { class: 'chose' }, line.chose), ' ');
  if (line.why) text.append(whyButton(line.id));
  row.append(at, text);
  return row;
}

/** `lines`, newest first, under a heading for each day; `whose` picks each line's face. */
export function sewnDays(
  lines: readonly LedgerLine[],
  whose: (line: LedgerLine) => PersonView | undefined,
): HTMLElement[] {
  const now = lines[0]?.clock.year ?? 0;
  let day = '';
  return lines.flatMap((line) => {
    const on = dayOf(line, now);
    const head = on === day ? [] : [el('h4', { class: 'dayhead' }, on)];
    day = on;
    return [...head, sewnLine(line, whose(line))];
  });
}

/** Puts `line` at the top of `list`, under its day's heading, which always names the year. */
export function addSewn(list: HTMLElement, line: LedgerLine, whose: PersonView | undefined): void {
  const { day, monthName, year } = line.clock;
  const on = `${day} ${monthName}, Year ${year}`;
  if (list.firstElementChild?.textContent !== on) list.prepend(el('h4', { class: 'dayhead' }, on));
  list.firstElementChild!.after(sewnLine(line, whose));
}
