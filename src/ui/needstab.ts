// The Needs page of one person (P2.2, 8U Slice 5): their mood by the face, a thread for each need
// with its red knot, then their home, how they take the work-hours law, their warmth line, what they
// wear, their tools and what they keep. Filled in place each snapshot, so an open chain stays.
import type { WalkerView } from '../worker/index.ts';
import { keepChains } from './chains.ts';
import { el, whyButton } from './dom.ts';
import { keptRows } from './keptrows.ts';
import { fillNeed, needRow } from './person.ts';

export class NeedsTab {
  /** Their mood, which stands beside the face. */
  mood = needRow();
  private needs: HTMLElement[] = [];
  private readonly extra = el('div', { class: 'wearmem', 'data-testid': 'wear-memories' });
  private readonly item: (id: number) => void;

  /** `item` opens the page of a tool they hold (view only). */
  constructor(item: (id: number) => void) {
    this.item = item;
  }

  rows(w: WalkerView | undefined): HTMLElement[] {
    this.mood = needRow();
    this.needs = (w?.needs ?? []).map(() => needRow());
    this.extra.dataset['shown'] = '';
    return [
      el('p', { class: 'aside' }, 'A thread that ends before the red knot needs care.'),
      ...this.needs,
      this.extra,
    ];
  }

  fill(w: WalkerView | undefined): void {
    if (!w) return;
    fillNeed(this.mood, w.mood);
    w.needs.forEach((n, k) => {
      const row = this.needs[k];
      // Warmth shows this person's own line, not the usual one (V-046).
      if (row) fillNeed(row, n.name === 'Warmth' ? { ...n, line: w.warmLine.line } : n);
    });
    this.fillExtra(w);
  }

  /** What stands under the needs, redrawn only when it changes. */
  private fillExtra(w: WalkerView): void {
    const shown = JSON.stringify([w.wearing, w.tools, w.kept, w.law, w.warmLine, w.home]);
    if (this.extra.dataset['shown'] === shown) return;
    this.extra.dataset['shown'] = shown;
    const law = w.law
      ? el('p', { 'data-line': String(w.law.why) })
      : el('p', {}, 'Keeps the customary hours.');
    if (w.law)
      law.append(
        el('b', {}, `Work hours: ${w.law.answer}.`),
        ` ${w.law.text} `,
        whyButton(w.law.why),
      );
    const home = el('p', { 'data-testid': 'home' });
    if (w.home) {
      home.append(`${w.home.text} `);
      if (w.home.why !== undefined) home.append(whyButton(w.home.why));
    }
    const rows = [
      ...(w.home ? [el('h3', {}, 'Home'), home] : []),
      el('h3', {}, 'The law'),
      law,
      el('h3', {}, 'Warmth line'),
      el('p', {}, w.warmLine.text),
      el('h3', {}, 'Wearing'),
      ...wearingRows(w),
      el('h3', {}, 'Tools'),
      ...this.toolRows(w),
      ...keptRows(w.kept),
    ];
    keepChains(this.extra, () => this.extra.replaceChildren(...rows));
  }

  /** Each tool with its hours left, a button to its page; owned like a bed, so no lever. */
  private toolRows(w: WalkerView): HTMLElement[] {
    if (!w.tools.length) return [el('p', { class: 'muted' }, 'No tools of their own yet.')];
    const rows = w.tools.map((t) => {
      const go = el('button', { type: 'button', class: 'why', 'data-testid': 'tool' }, t.text);
      go.addEventListener('click', () => this.item(t.id));
      const row = el('div', { class: 'prow' });
      row.append(el('b', {}, t.kind), go);
      return row;
    });
    const note =
      'Tools are kept like beds. The best tool of each kind goes to whoever does that work most.';
    return [...rows, el('p', { class: 'aside' }, note)];
  }
}

/** A row per garment worn: its slot, "Wool tunic, good", and "by Eadgyth · worn 40% · warms 2°"
 * with a why? to the line that made it; the worker's words. */
function wearingRows(w: WalkerView): HTMLElement[] {
  if (!w.wearing?.length) return [el('p', { class: 'muted' }, 'Nothing to wear.')];
  return w.wearing.map((r) => {
    const text = el('span', {});
    text.append(el('b', {}, r.text), el('br'), el('small', { class: 'aside' }, r.detail));
    const row = el('div', { class: 'prow wear', 'data-testid': 'wearing-row' });
    row.append(el('b', { class: 'slot' }, r.slot), text);
    if (r.why !== undefined) row.append(whyButton(r.why));
    return row;
  });
}
