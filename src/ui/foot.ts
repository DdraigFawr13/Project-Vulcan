// A page's tabs along its foot, over the menu's words (8U Slice 5, docs/FIRELIT_CLOTH.md): one
// person's pages, and the book's. The open one is a patch of ember cloth.
import { el } from './dom.ts';

export interface FootTab {
  id: string;
  label: string;
  attrs: Record<string, string>;
}

/** What a page may have beside its rows: buttons by the title, a line under it, tabs at its foot. */
export interface PageParts {
  beside?: readonly HTMLElement[];
  sub?: string;
  foot?: { tabs: readonly FootTab[]; on: string; pick(id: string): void };
}

export function footTabs(
  tabs: readonly FootTab[],
  on: string,
  pick: (id: string) => void,
): HTMLElement[] {
  return tabs.map(({ id, label, attrs }) => {
    const all = { type: 'button', 'aria-pressed': String(id === on), ...attrs };
    const b = el('button', all, label);
    b.addEventListener('click', () => pick(id));
    return b;
  });
}
