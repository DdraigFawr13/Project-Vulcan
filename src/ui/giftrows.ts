// The gift section at the top of the Skills tab (P7 Slice 5, V-338 q2): the gilt school mark, the
// Secret or Known tag (as the dark paths show theirs), then a row each, with why? to its line.
// For the player alone; read-only but for why? (V-041). Every word is the worker's.
import type { GiftSheetView, KnownGiftedView } from '../worker/index.ts';
import { el } from './dom.ts';
import { giftMark } from './giftmarks.ts';

const why = (line: number): HTMLElement =>
  el('button', { type: 'button', class: 'why', 'data-why': String(line) }, 'why?');

/** The section; nothing for one with no gift. */
export function giftRows(g: GiftSheetView | undefined): HTMLElement[] {
  if (!g) return [];
  const head = el('h3', { class: 'gifthead', 'data-testid': 'gift-head' });
  head.append(giftMark(g.school), 'The gift');
  if (g.tag) head.append(' ', el('span', { class: `darktag${g.known ? ' known' : ''}` }, g.tag));
  const rows = g.rows.map((r) => {
    const row = el('div', { class: 'memrow gift', 'data-testid': 'gift-row' });
    const text = el('span', { class: 't' });
    if (r.mark) text.append(giftMark(r.mark));
    text.append(r.text);
    row.append(el('span', { class: 'band' }, r.band), text, r.why ? why(r.why) : el('span'));
    if (r.note) row.append(el('span', { class: 'r' }, r.note));
    return row;
  });
  return [head, ...rows];
}

/** Under the Strange ways law: the Gifted the valley knows of, a row each (V-338 q4). */
export function knownGiftedRows(v: KnownGiftedView | undefined): HTMLElement[] {
  if (!v) return [];
  const rows = v.rows.map((r) => {
    const row = el('div', { class: 'memrow belief', 'data-testid': 'gifted-row' });
    const text = el('span', { class: 't' });
    text.append(giftMark(r.school), r.text);
    row.append(text, why(r.why));
    return row;
  });
  const none = v.none ? [el('p', { class: 'muted' }, v.none)] : [];
  const ways = v.ways ? [el('p', { 'data-testid': 'gift-ways' }, v.ways)] : [];
  return [el('h4', {}, v.head), ...ways, ...rows, ...none, el('p', { class: 'aside' }, v.note)];
}
