// A page's tabs along its foot, over the menu's words (8U Slice 5, docs/FIRELIT_CLOTH.md): one
// person's pages, and the book's. The open one is a patch of ember cloth.
import type { Tapped } from '../render/index.ts';
import { el } from './dom.ts';

/** The book's pages, in the order its list and its tabs show them. */
export type BookPage = 'dawn' | 'ledger' | 'region' | 'stops' | 'saves';
export const BOOK: readonly (readonly [BookPage, string])[] = [
  ['dawn', 'Yesterday'],
  ['ledger', 'Ledger'],
  ['region', 'Region'],
  ['stops', 'Stops'],
  ['saves', 'Saves'],
];

export interface FootTab {
  id: string;
  label: string;
  attrs: Record<string, string>;
}

/** What a page may have beside its rows: buttons by the title, a line under it, tabs at its foot. */
export interface PageParts {
  beside?: readonly HTMLElement[];
  sub?: string | undefined;
  /** What a low sheet is about: outlined on the map, its picture before the title. */
  of?: Tapped | { frame: string } | undefined;
  /** What it is about, for a page whose title changes while it is open. */
  same?: number;
  foot?: { tabs: readonly FootTab[]; on: string; pick(id: string): unknown };
}

export function footTabs(
  tabs: readonly FootTab[],
  on: string,
  pick: (id: string) => unknown,
): HTMLElement[] {
  return tabs.map(({ id, label, attrs }) => {
    const all = { type: 'button', 'aria-pressed': String(id === on), ...attrs };
    const b = el('button', all, label);
    b.addEventListener('click', () => pick(id));
    return b;
  });
}
