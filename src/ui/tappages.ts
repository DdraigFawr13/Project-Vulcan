// The low sheets the worker sends by themselves (8U Slice 6, split from sheets.ts): an item's page,
// kept fresh while it is open, and a tapped animal's, the reeve's or raiders'. View only (V-015).
import type { AnimalPage, DangerPage, FromWorker, ItemView, LedgerLine } from '../worker/index.ts';
import type { ReevePage as MetPage, TalePage } from '../worker/index.ts';
import { animalRows, goneRows } from './animalsheet.ts';
import { DangerSheet, type DangerDeps, type DangerMessage } from './dangersheet.ts';
import { el } from './dom.ts';
import type { PageParts } from './foot.ts';
import { itemRows } from './itemsheet.ts';
import { taleRows } from './legends.ts';
import type { Panel } from './panel.ts';
import { reeveGone, reeveRows } from './reevesheet.ts';

export interface TapDeps extends Omit<DangerDeps, 'show'> {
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
  private readonly dangers: DangerSheet;
  private readonly deps: TapDeps;

  constructor(deps: TapDeps) {
    this.deps = deps;
    this.dangers = new DangerSheet(deps);
  }

  /** Whether `message` was the page of something tapped, now shown. */
  arrived(message: FromWorker): boolean {
    if (message.type === 'item') this.showItem(message.item);
    else if (message.type === 'animalPage') this.showAnimal(message.page);
    else if (message.type === 'reevePage' || message.type === 'raidPage') this.showMet(message);
    else if (message.type === 'legends') this.deps.panel.ledger.showLegends(message.legends);
    else if (message.type === 'talePage') this.showTale(message.page);
    else return false;
    return true;
  }

  /** A danger's page, or the list of them: what was shown, if it was. */
  danger(message: DangerMessage): DangerPage | undefined {
    return this.dangers.show(message);
  }

  private showItem(item: ItemView | undefined): void {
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
    this.dangers.snapshot();
    const { item } = this;
    if (!item || this.deps.panel.kind !== 'item' || item.asked) return;
    item.asked = true;
    this.deps.open(item.id);
  }

  /** The page of one tale (P8 Slice 11). */
  private showTale(page: TalePage | undefined): void {
    const { panel } = this.deps;
    const rows = page ? taleRows(page, this.deps.send) : [el('p', {}, 'Nobody tells it any more.')];
    const all = el('button', { type: 'button', 'data-testid': 'tale-all' }, 'All the legends');
    all.addEventListener('click', () => {
      panel.ledger.show('legends');
      this.deps.opened();
    });
    rows.push(el('div', { class: 'row recapfoot' }, all));
    panel.showView(
      'tale',
      page?.title ?? 'A tale',
      rows,
      page && { sub: page.when, same: page.id },
    );
    this.deps.opened();
  }

  /** The herd or pack page of a tapped animal (Bundle 2). */
  private showAnimal(page: AnimalPage | undefined): void {
    const rows = page ? animalRows(page, this.row) : goneRows();
    this.show(page?.title ?? 'Animal', rows, page && { sub: page.who, of: { animal: page.id } });
  }

  /** The lord's reeve (6C Slice 4), or raiders (P8 Slice 5). */
  private showMet({
    type,
    page,
  }: {
    type: 'reevePage' | 'raidPage';
    page: MetPage | undefined;
  }): void {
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
