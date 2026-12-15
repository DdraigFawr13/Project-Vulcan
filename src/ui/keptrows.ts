// Kept old things (P7 Slice 9, V-364 q3): a "Kept" section under a keeper's Tools, and the same
// rows on the home store's page while the store holds one. No face mark. Words and lines are the
// worker's; nothing here is a lever (V-041).
import type { KeptView } from '../worker/index.ts';
import { el, kvList } from './dom.ts';

/** The section's heading and each thing's rows; nothing when none is kept. */
export function keptRows(kept: readonly KeptView[] | undefined, head = 'Kept'): HTMLElement[] {
  if (!kept?.length) return [];
  return [
    el('h3', { 'data-testid': 'kept' }, head),
    ...kept.map((k) => {
      const list = kvList(k.rows.map((r) => [r.name.toLowerCase(), r.text, r.why]));
      list.dataset['testid'] = 'kept-thing';
      list.setAttribute('aria-label', k.name);
      return list;
    }),
  ];
}
