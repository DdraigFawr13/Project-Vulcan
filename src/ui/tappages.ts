// The low sheets the worker sends by themselves (8U Slice 6, split from sheets.ts): an item's page,
// kept fresh while it is open, and a tapped animal's, the reeve's or raiders'. View only (V-015).
import type { AnimalPage, ItemView, LedgerLine, ReevePage as MetPage } from '../worker/index.ts';
import { animalRows, goneRows } from './animalsheet.ts';
import { el } from './dom.ts';
import type { PageParts } from './foot.ts';
import { itemRows } from './itemsheet.ts';
import type { Panel } from './panel.ts';
import { reeveGone, reeveRows } from './reevesheet.ts';

export interface TapDeps {
  panel: Panel;
  /** Asks the worker for an item's page; `showItem` draws the answer. */
  open(id: number): void;
  /** Moves the camera to a place and outlines it; `keep` leaves the sheet open. */
  show(x: number, y: number, z: number, keep?: boolean): void;
  /** A page opened: no person ringed; the menu lights its word. */
  opened(): void;
}

export class TapPages {
  /** The item page open: its id, what it shows (as JSON) and whether a fresh copy is asked for. */
  private item: { id: number; key: string; asked: boolean } | undefined;
  private readonly deps: TapDeps;

  constructor(deps: TapDeps) {
    this.deps = deps;
  }

  showItem(item: ItemView | undefined): void {
    const { panel } = this.deps;
    if (!item) {
      this.item = undefined;
      return panel.showView('item', 'Item', [el('p', { class: 'muted' }, 'It is gone.')]);
    }
    const key = JSON.stringify(item);
    const open = this.item;
    const refresh = open?.asked;
    if (open) open.asked = false;
    if (refresh && panel.kind !== 'item') return; // another sheet came up meanwhile
    // A refresh with nothing new leaves the page (and any chain opened on it) alone.
    if (open?.id === item.id && open.key === key && panel.kind === 'item') return;
    this.item = { id: item.id, key, asked: false };
    const rows = itemRows(item, {
      lineRow: (line, prefix) => panel.lineRow(line, prefix),
      look: (x, y, z) => this.deps.show(x, y, z, true),
    });
    panel.showView('item', item.name, rows, { of: { frame: item.frame } });
    this.deps.opened();
  }

  /** The item page redraws from each snapshot (its wear and holder move), one ask in flight. */
  snapshot(): void {
    const { item } = this;
    if (!item || this.deps.panel.kind !== 'item' || item.asked) return;
    item.asked = true;
    this.deps.open(item.id);
  }

  /** The herd or pack page of a tapped animal (Bundle 2). */
  showAnimal(page: AnimalPage | undefined): void {
    const rows = page ? animalRows(page, this.row) : goneRows();
    this.show(page?.title ?? 'Animal', rows, page && { sub: page.who, of: { animal: page.id } });
  }

  /** The lord's reeve (6C Slice 4), or raiders (P8 Slice 5). */
  showMet({ type, page }: { type: 'reevePage' | 'raidPage'; page: MetPage | undefined }): void {
    const other = type === 'raidPage' ? 'Raiders' : 'The reeve';
    const rows = page ? reeveRows(page, this.row) : reeveGone(type === 'raidPage');
    const of = page?.raid ? { raid: page.raid } : ('reeve' as const);
    this.show(page?.title ?? other, rows, page && { sub: page.who, of });
  }

  private readonly row = (line: LedgerLine) => this.deps.panel.lineRow(line);

  private show(title: string, rows: HTMLElement[], parts?: PageParts): void {
    this.deps.panel.showView('animal', title, rows, parts);
    this.deps.opened();
  }
}
