// What stands under the map on the play screen (8U Slice 3): the band of people, the line of news,
// and over the map's corner the Names and Bell buttons. The page shows what the worker sends; Names
// is a view aid and the bell a colony lever, neither an order to one person (V-015, V-041).
import type { LedgerLine, PersonView, RingView, WalkerView } from '../worker/index.ts';
import type { Alerts } from './alerts.ts';
import { Band, type BandActions } from './band.ts';
import { el } from './dom.ts';

export interface PlayActions extends BandActions {
  /** The names button: ring and name everyone on the map, or stop. */
  names(on: boolean): void;
  /** The bell (P8 Slice 3, V-378 q2): one tap rings it, a second stands it down. */
  bell(on: boolean): void;
}

export class Play {
  readonly band: Band;
  private readonly alerts: Alerts;
  /** Ember while it rings; the ring shows as sent until a snapshot carries it. */
  private readonly bell = el(
    'button',
    { type: 'button', class: 'bellplate', 'data-testid': 'bell', 'aria-pressed': 'false' },
    'Bell',
  );
  private ringing = false;
  /** The ring sent and not yet seen in a snapshot. */
  private sent: boolean | undefined;

  constructor(root: HTMLElement, alerts: Alerts, actions: PlayActions) {
    this.alerts = alerts;
    this.band = new Band(actions);
    this.bell.addEventListener('click', () => {
      this.sent = !this.ringing;
      this.showBell(this.sent);
      actions.bell(this.sent);
    });
    const names = el(
      'button',
      { type: 'button', class: 'namesbtn', 'data-testid': 'names', 'aria-pressed': 'false' },
      'Names',
    );
    names.addEventListener('click', () => {
      const on = names.getAttribute('aria-pressed') !== 'true';
      names.setAttribute('aria-pressed', String(on));
      actions.names(on);
    });
    const onMap = el('div', { class: 'mapbtns' });
    onMap.append(names, this.bell);
    const lower = el('div', { class: 'hud lower' });
    lower.append(onMap, this.band.root, alerts.line);
    root.append(lower);
  }

  /** The bell as the latest snapshot has it. */
  setBell(view: RingView): void {
    if (this.sent !== undefined && view.ringing !== this.sent) return;
    this.sent = undefined;
    if (view.ringing !== this.ringing) this.showBell(view.ringing);
  }

  private showBell(on: boolean): void {
    this.ringing = on;
    this.bell.setAttribute('aria-pressed', String(on));
    this.bell.setAttribute('aria-label', on ? 'The bell rings: stand it down' : 'Ring the bell');
  }

  /** The colony, as the world began or loaded; `keep` holds the alerts when someone came or left. */
  setPeople(people: readonly PersonView[], keep = false): void {
    if (!keep) {
      this.band.setOrder([]);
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
