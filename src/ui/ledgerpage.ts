// The book's Ledger (8U Slice 5, docs/FIRELIT_CLOTH.md): its newest lines down a cord under the day
// they fell on, the Chronicle of recaps (V-191), the Legends (P8 Slice 11) and the Trips of scouts (6W Slice 6). Words from
// the worker (GAME-02).
import type { LedgerLine, LegendsView, TripsView } from '../worker/index.ts';
import { el } from './dom.ts';
import { footTabs, type FootTab } from './foot.ts';
import { addSewn } from './ledgerlines.ts';
import { legendRows } from './legends.ts';
import type { Panel, PanelActions } from './panel.ts';
import { TripRows } from './triprows.ts';

export type LedgerTab = 'lines' | 'chronicle' | 'legends' | 'trips';
const TABS: readonly FootTab[] = [
  ['lines', 'Lines'],
  ['chronicle', 'Chronicle'],
  ['legends', 'Legends'],
  ['trips', 'Trips'],
].map(([id, label]) => ({ id: id!, label: label!, attrs: { 'data-testid': `ledger-${id}` } }));

const TRIP_LINE = /^land\.|^work\.tookUpScouting(Beyond)?$/;

/** What adds a card to the Legends, or a mark to one. */
const LEGEND_LINE = /^(health\.died|mark\.(wallCarved|carved)|song\.made|tale\.byname)$/;

/** The page keeps this many newest lines; the full ledger is in saves and the export. */
export const LEDGER_LINES = 200;

export class LedgerPage {
  private tab: LedgerTab = 'lines';
  /** The newest ledger lines, oldest first; saves.ts keeps them. */
  lines: LedgerLine[] = [];
  private readonly list = el('div', { class: 'ledgerlist' });
  private readonly trips: TripRows;
  private readonly panel: Panel;
  private readonly actions: PanelActions;

  constructor(panel: Panel, actions: PanelActions) {
    this.panel = panel;
    this.actions = actions;
    this.trips = new TripRows({
      lineRow: (l) => panel.lineRow(l),
      show: (x, y) => actions.showAt(x, y),
      person: (id) => actions.person(id),
    });
  }

  /** Opens at `tab`; Legends and Trips are filled when the worker answers. */
  show(tab: LedgerTab = 'lines'): void {
    this.tab = tab;
    const tabs = el('div', { class: 'tabs' });
    tabs.append(...footTabs(TABS, tab, (t) => this.show(t as LedgerTab)));
    this.list.replaceChildren(...(tab === 'chronicle' ? this.actions.chronicle() : []));
    this.panel.showView('ledger', 'The ledger', [tabs, this.list]);
    if (tab === 'trips' || tab === 'legends') this.actions.ask({ type: tab });
    this.addLines(this.lines);
  }

  /** A world began or loaded. */
  reset(): void {
    this.trips.reset();
  }

  private open(tab: LedgerTab): boolean {
    return this.panel.kind === 'ledger' && this.tab === tab;
  }

  /** The worker's Trips view, into an open Trips tab. */
  showTrips(view: TripsView): void {
    if (this.open('trips')) this.list.replaceChildren(...this.trips.draw(view));
  }

  /** The worker's Legends view, into an open Legends tab. */
  showLegends(view: LegendsView): void {
    if (this.open('legends'))
      this.panel.redraw(() => this.list.replaceChildren(...legendRows(view, this.actions)));
  }

  /** New lines at the top of an open Lines tab, keeping the newest `LEDGER_LINES`. */
  addLines(lines: readonly LedgerLine[]): void {
    // An open Trips tab asks again when one of its trips gets a line (6W Slice 6).
    if (this.open('trips') && lines.some((l) => TRIP_LINE.test(l.type)))
      this.actions.ask({ type: 'trips' });
    if (this.open('legends') && lines.some((l) => LEGEND_LINE.test(l.type)))
      this.actions.ask({ type: 'legends' });
    if (!this.open('lines')) return;
    for (const line of lines) addSewn(this.list, line, this.actions.whose(line));
    const rows = this.list.querySelectorAll(':scope > [data-line]');
    if (rows.length <= LEDGER_LINES) return;
    // Everything from the first line too many goes, and the heading of a day left empty.
    while (this.list.lastElementChild !== rows[LEDGER_LINES - 1])
      this.list.lastElementChild!.remove();
  }
}
