// The market page (6D Slice 8, V-260, mock-up q3): the lord's market right, what comes next, the
// last market day and the carts this year, each a ledger line. Read only: the stock levels decide
// what a cart takes (Stock sheet), so nothing here trades or sends anyone (V-041). Every word is
// the worker's `MarketView` (GAME-02).
import type { LedgerLine, MarketView } from '../worker/index.ts';
import { el } from './dom.ts';

/** The page's rows; `row` draws a ledger line. */
export function marketRows(m: MarketView, row: (line: LedgerLine) => HTMLElement): HTMLElement[] {
  const fact = (key: string, value: string): HTMLElement => {
    const r = el('div', { class: 'prow animal', 'data-testid': 'market-row' });
    r.append(el('b', {}, key), el('span', {}, value));
    return r;
  };
  const rows = [el('p', { class: 'aside' }, m.sub), fact('Market', m.right)];
  if (m.rightLine) rows.push(row(m.rightLine));
  rows.push(fact(m.rightLine ? 'Next' : 'Next cart', m.next));
  if (m.lastDay) rows.push(el('h4', {}, 'The last market day'), row(m.lastDay));
  rows.push(el('h4', {}, 'Carts this year'));
  if (!m.carts.length) rows.push(el('p', { class: 'muted' }, 'No cart has come this year yet.'));
  rows.push(...m.carts.map(row));
  return rows;
}
