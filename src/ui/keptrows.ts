// Kept old things (P7 Slice 9, V-364 q3): a "Kept" section under a keeper's Tools, and the same
// rows on the home store's page while the store holds one. No face mark. Words and lines are the
// worker's; nothing here is a lever (V-041). Also a tile's magic sections (circle, blessed row,
// raised beast, still), dark-path ones tagged Secret or Known as the dark paths show theirs.
import type { KeptView, MagicSection } from '../worker/index.ts';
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

/** A tile's magic sections: a heading (Secret or Known for dark-path rows), then its rows. */
export function magicRows(magic: readonly MagicSection[] | undefined): HTMLElement[] {
  return (magic ?? []).flatMap((m) => {
    const head = el('h3', { 'data-testid': 'magic-head' }, m.head);
    if (m.tag)
      head.append(' ', el('span', { class: `darktag${m.tag === 'Known' ? ' known' : ''}` }, m.tag));
    const list = kvList(m.rows.map((r) => [r.name.toLowerCase(), r.text, r.why]));
    list.dataset['testid'] = 'magic-rows';
    return [head, list];
  });
}
