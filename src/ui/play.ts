// What stands under the map on the play screen (8U Slice 3): the band of people, the line of news
// and the menu's five words. The page shows what the worker sends (GAME-02).
import type { LedgerLine, PersonView, WalkerView } from '../worker/index.ts';
import type { Alerts } from './alerts.ts';
import { Band, type BandActions } from './band.ts';
import { el } from './dom.ts';

export class Play {
  readonly band: Band;
  private readonly alerts: Alerts;

  constructor(root: HTMLElement, alerts: Alerts, menu: HTMLElement, actions: BandActions) {
    this.alerts = alerts;
    this.band = new Band(actions);
    const lower = el('div', { class: 'hud lower' });
    lower.append(this.band.root, alerts.root, menu);
    root.append(lower);
  }

  /** The colony, as the world began or loaded; `keep` holds the alerts when someone came or left. */
  setPeople(people: readonly PersonView[], keep = false): void {
    if (!keep) {
      this.band.reset();
      this.alerts.reset();
    }
    this.band.setPeople(people);
  }

  snapshot(walkers: readonly WalkerView[], order: readonly number[] | undefined): void {
    if (order) this.band.setOrder(order);
    this.band.setWalkers(walkers);
  }

  addLines(lines: readonly LedgerLine[], unread: boolean): void {
    this.alerts.add(lines, unread);
  }
}
