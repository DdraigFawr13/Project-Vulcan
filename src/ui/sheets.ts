// The play screens wired together: the band and the news (play.ts) and every sheet. Levers go out as
// commands for the next tick; Show on an alert moves the camera to a place, never a person.
import type {
  AsksView,
  BuildView,
  FromWorker,
  LawView,
  AnimalPage,
  ReevePage,
  ItemView,
  LedgerLine,
  PersonView,
  Speed,
  ToWorker,
  WalkerView,
} from '../worker/index.ts';
import { animalRows, goneRows } from './animalsheet.ts';
import { AsksSheet } from './askssheet.ts';
import { reeveGone, reeveRows } from './reevesheet.ts';
import { BuildSheet } from './build.ts';
import { itemRows } from './itemsheet.ts';
import { Dawn } from './dawn.ts';
import { el } from './dom.ts';
import type { Panel } from './panel.ts';
import { LawSheet } from './laws.ts';
import { HomesPage } from './homes.ts';
import { petitionsOpen } from './standingrows.ts';
import { PersonSheet } from './personsheet.ts';
import { Alerts } from './alerts.ts';
import { Pins } from './pins.ts';
import { Play } from './play.ts';
import { Recaps } from './recaps.ts';
import { testModeOn } from './testmode.ts';
import { threadHeld } from './thread.ts';
import { TownSheet } from './townsheet.ts';
import { WorkSheet, type Day } from './work.ts';

/** Those on the map and the Work sheet: not one taken by the Fair Folk (P7 Slice 9), whose
 * figure alone stays in the band. */
const here = (people: readonly PersonView[]): readonly PersonView[] =>
  people.filter((p) => !p.taken);

export interface SheetDeps {
  /** The HUD; the band and the news stand at its foot. */
  root: HTMLElement;
  /** The menu's five words, under the news. */
  menu: HTMLElement;
  panel: Panel;
  send(message: ToWorker): void;
  /** The tick of the last snapshot; levers are asked for the tick after it. */
  tick(): number;
  /** The valley's name until it has one of its own. */
  place(): string;
  /** The ledger lines the page holds, oldest first. */
  lines(): readonly LedgerLine[];
  /** Moves the camera to a place (and its level) and marks it; `keep` leaves the sheet open. */
  show(x: number, y: number, z: number, keep?: boolean): void;
  /** A page opened from the band, the news or another page: the menu lights its word. */
  opened(): void;
  /** Draws everyone on the map: as the world begins or loads, and when someone comes or goes. */
  drawPeople(people: readonly PersonView[]): void;
  /** The camera finds a person (and their level); the view only, never an order (V-015). */
  find(id: number): void;
  /** Show, by the name on a tall page: finds them, if they have a place on the map. */
  showOn(p: PersonView): HTMLElement[];
  /** Rings the person whose sheet is open on the map, pulsing once if `pulse`; or no one. */
  follow(id: number | undefined, pulse: boolean): void;
  /** Sets the speed, as the bar does: a recap's Carry on (V-191). */
  speed(speed: Speed): void;
  /** The red count of asks waiting (6C Slice 4), for Moot. */
  asks(waiting: number): void;
  /** Centres a surface tile clear of the sheet (the view only). */
  focus(x: number, y: number): void;
}

export class Sheets {
  private people: readonly PersonView[] = [];
  private walkers: readonly WalkerView[] = [];
  private day: Day = { workFrom: 6, workTo: 18, sleepFrom: 22, dawn: 6, dusk: 18 };
  private workKey = '';
  private buildView: BuildView | undefined;
  private buildKey = '';
  private lawView: LawView | undefined;
  private lawKey = '';
  private asksView: AsksView | undefined;
  private readonly asks: AsksSheet;
  /** The item page open: its id, what it shows (as JSON) and whether a fresh copy is asked for. */
  private itemOpen: { id: number; key: string; asked: boolean } | undefined;
  /** A world just began or loaded; its first batch of lines is not news. */
  private loaded = false;
  /** The person whose sheet is open. */
  private selected: number | undefined;
  private readonly play: Play;
  private readonly work: WorkSheet;
  private readonly build: BuildSheet;
  private readonly laws: LawSheet;
  private readonly person: PersonSheet;
  private readonly dawn: Dawn;
  private readonly recaps: Recaps;
  /** Who the player keeps in the band (8U Slice 3): this device's, never the save's. */
  private readonly pins = new Pins((people) => {
    this.deps.send({ type: 'setPins', people: [...people] });
    this.play.band.setPins(people);
  });
  /** The mood, town and hall pages, opened by the words by the clock (6D Slice 4). */
  readonly town: TownSheet;
  private readonly homes = new HomesPage((p) => this.showPerson(p));

  /** Person `id`, gone or not. */
  readonly known = (id: number) => this.homes.everyone.find((p) => p.id === id);
  /** The first person a line is about, whose face it wears. */
  readonly whose = (line: LedgerLine) => line.actors?.map(this.known).find((p) => p);
  private readonly deps: SheetDeps;

  constructor(deps: SheetDeps) {
    this.deps = deps;
    const command = (kind: string, data: Record<string, string | number>) =>
      deps.send({ type: 'command', tick: deps.tick() + 1, kind, data });
    this.work = new WorkSheet({
      setPriority: (person, job, level) => command('setPriority', { person, job, level }),
      person: (p) => this.showPerson(p),
      openLaws: () => this.openLaw(this.lawView?.id),
      refresh: () => this.refresh(),
    });
    this.build = new BuildSheet({
      setBuild: (kind, level) => command('setBuild', { kind, level }),
      sendBack: (kind, id) => command('sendBack', { [kind]: id }),
      sendBackWork: (work) => command('sendBackWork', { work }),
      focus: (x, y) => deps.focus(x, y),
      refresh: () => this.refreshBuild(),
    });
    this.asks = new AsksSheet(command, {
      setLaw: (law, setting) => command('setLaw', { law, setting }),
      letStand: (faction) => command('letStand', { faction }),
      law: (id) => this.openLaw(id),
    });
    this.town = new TownSheet({
      ...deps,
      opened: () => (this.select(undefined), deps.opened()),
    });
    this.laws = new LawSheet({
      lineRow: (line) => deps.panel.lineRow(line),
      setLaw: (law, setting) => command('setLaw', { law, setting }),
      setSafe: (house) => command('setSafe', { house }),
      refresh: () => this.refreshLaws(),
    });
    this.person = new PersonSheet(deps.panel, {
      folk: this.homes,
      work: (p, w) => this.work.personRows(p, w),
      lines: deps.lines,
      item: (id) => this.openItem(id),
      pin: (p) => [...deps.showOn(p), ...this.pins.button(p)],
      ...(testModeOn(new URLSearchParams(location.search)) && {
        hurt: (person: number, part: string, severity: string) =>
          command('hurt', { person, part, severity }),
        sicken: (person: number, ill: string) => command('sicken', { person, ill }),
      }),
    });
    this.dawn = new Dawn(deps.panel, deps.lines, (l) => this.whose(l), deps.opened);
    this.recaps = new Recaps({
      panel: deps.panel,
      send: deps.send,
      speed: deps.speed,
      opened: () => (this.select(undefined), deps.opened()),
    });
    const alerts = new Alerts({
      panel: deps.panel,
      show: (x, y, z) => deps.show(x, y, z),
      opened: () => (this.select(undefined), deps.opened()),
      why: (id) => deps.send({ type: 'why', id }),
    });
    this.play = new Play(deps.root, alerts, deps.menu, {
      person: (p) => (this.showPerson(p), deps.find(p.id)),
      more: () => this.showHomes(true),
    });
  }

  /** The band, as a world begins or loads. */
  setPeople(people: readonly PersonView[], valley: string): void {
    this.people = here(people);
    this.loaded = true;
    this.dawn.reset();
    this.recaps.reset();
    this.deps.panel.ledger.reset();
    this.deps.drawPeople(this.people);
    this.play.setPeople(people);
    this.homes.setPeople(people);
    this.pins.open(valley, people);
  }

  /** Someone came, stayed or left (P5.9): the band follows, the alerts stay. */
  updatePeople(people: readonly PersonView[]): void {
    this.people = here(people);
    this.deps.drawPeople(this.people);
    this.play.setPeople(people, true);
    this.homes.setPeople(people, true);
    this.pins.people(people);
    this.person.people(people);
  }

  showPerson(p: PersonView): void {
    this.person.show(p);
    this.select(p.id);
    this.deps.opened();
  }

  /** Asks for an item's page; `showItem` draws the answer. */
  openItem(id: number): void {
    this.deps.send({ type: 'item', id });
  }

  showItem(item: ItemView | undefined): void {
    const { panel } = this.deps;
    if (!item) {
      this.itemOpen = undefined;
      return panel.showView('item', 'Item', [el('p', { class: 'muted' }, 'It is gone.')]);
    }
    const key = JSON.stringify(item);
    const open = this.itemOpen;
    const refresh = open?.asked;
    if (open) open.asked = false;
    if (refresh && panel.kind !== 'item') return; // another sheet came up meanwhile
    // A refresh with nothing new leaves the page (and any chain opened on it) alone.
    if (open?.id === item.id && open.key === key && panel.kind === 'item') return;
    this.itemOpen = { id: item.id, key, asked: false };
    const rows = itemRows(item, {
      lineRow: (line, prefix) => panel.lineRow(line, prefix),
      look: (x, y, z) => this.deps.show(x, y, z, true),
    });
    panel.showView('item', item.name, rows);
    this.select(undefined);
    this.deps.opened();
  }

  /** The herd or pack page of a tapped animal (Bundle 2); view only. */
  showAnimal(page: AnimalPage | undefined): void {
    const row = (line: LedgerLine) => this.deps.panel.lineRow(line);
    this.viewOnly(page?.title ?? 'Animal', page ? animalRows(page, row) : goneRows());
  }

  /** The lord's reeve, tapped on the map (6C Slice 4); view only. */
  showReeve(page: ReevePage | undefined): void {
    const row = (line: LedgerLine) => this.deps.panel.lineRow(line);
    this.viewOnly(page?.title ?? 'The reeve', page ? reeveRows(page, row) : reeveGone());
  }

  private viewOnly(title: string, rows: HTMLElement[]): void {
    this.deps.panel.showView('animal', title, rows);
    this.select(undefined);
    this.deps.opened();
  }

  /** People by home, behind the menu's word and the band's "N more". */
  private showHomes(open = false): void {
    if (!this.homes.draw(this.deps.panel, open) || !open) return;
    this.select(undefined);
    this.deps.opened();
  }

  /** A page of the menu's words, the top line's or the book's Yesterday. */
  open(kind: 'asks' | 'work' | 'people' | 'build' | 'laws' | 'dawn' | 'town' | 'river'): void {
    if (kind === 'asks') return this.refreshAsks(true);
    if (kind === 'people') return this.showHomes(true);
    if (kind === 'town' || kind === 'river') return this.town.open(kind);
    if (kind === 'work') return this.refresh(true);
    if (kind === 'build') return this.refreshBuild(true);
    if (kind === 'laws') return (this.laws.turn(), this.refreshLaws(true));
    this.dawn.show();
    this.select(undefined);
  }

  /** One law's own page, from another page. */
  private openLaw(id: string | undefined): void {
    this.laws.turn(id);
    this.refreshLaws(true);
    this.deps.opened();
  }

  /** The Ledger's Chronicle tab (V-191). */
  chronicle(): HTMLElement[] {
    return this.recaps.chronicle();
  }

  /** Stay here, after a jump stopped early (6T fix A). */
  stay(): void {
    this.recaps.stay();
  }

  /** The recap switches, for the What stops play sheet. */
  recapRows(again: (bead: string) => void): HTMLElement[] {
    return this.recaps.rows(again);
  }

  /** The band lights and the map rings the person whose sheet is open; a newly opened one pulses. */
  private select(id: number | undefined): void {
    this.play.band.select(id);
    this.deps.follow(id, id !== this.selected);
    this.selected = id;
  }

  /** The panel closed. */
  closed(): void {
    this.select(undefined);
  }

  snapshot(message: Extract<FromWorker, { type: 'snapshot' }>): void {
    const { panel } = this.deps;
    const { walkers, day, law } = message;
    if (message.people) this.updatePeople(message.people);
    this.walkers = walkers;
    this.day = day;
    this.lawView = law;
    this.laws.homes = message.town.homes;
    this.asksView = message.asks;
    this.deps.asks(message.asks.waiting + petitionsOpen(law.colony));
    // A recap opening at a season's turn holds the dawn page back that night (V-191).
    this.recaps.snapshot(message);
    this.dawn.snapshot(message.yesterday, message.speed === 1 && !message.skipping);
    this.play.snapshot(walkers, message.band);
    this.homes.snapshot(walkers, message.homes);
    this.showHomes();
    // Settled here, not only by the Work sheet: a person's Work tab shows the same pending levers.
    this.work.settle(walkers);
    this.work.setShaft(message.mining);
    this.person.setWalkers(walkers);
    this.refresh();
    if (message.build) this.buildView = message.build;
    this.refreshBuild();
    this.refreshLaws();
    this.town.snapshot(law.colony.mood, message.town, message.river);
    this.refreshAsks();
    // The item page redraws from each snapshot (its wear and holder move), one ask in flight.
    const item = this.itemOpen;
    if (item && panel.kind === 'item' && !item.asked) {
      item.asked = true;
      this.openItem(item.id);
    }
  }

  lines(batch: readonly LedgerLine[]): void {
    // The first batch after a world begins or loads is its whole recent ledger: already seen.
    this.play.addLines(batch, !this.loaded);
    this.loaded = false;
    this.person.lines();
  }

  /** Redraws an open Work sheet when what it shows has changed (or `open`s it). */
  private refresh(open = false): void {
    const { panel } = this.deps;
    if (!open && (panel.kind !== 'work' || threadHeld())) {
      // A person's Work tab answers its own steppers at once.
      if (panel.kind === 'person') this.person.setWalkers(this.walkers);
      return;
    }
    const key = this.work.key(this.walkers, this.day, this.settingName());
    if (!open && key === this.workKey) return;
    this.workKey = key;
    panel.showView(
      'work',
      'People',
      this.work.rows(this.people, this.walkers, this.day, this.settingName()),
    );
    this.select(undefined);
  }

  /** The law's current setting in words, for the Work sheet's "Set by the work-hours law". */
  private settingName(): string {
    const v = this.lawView;
    return v?.settings.find((s) => s.id === v.setting)?.name ?? '';
  }

  /** Redraws an open Laws sheet when what it shows has changed (or `open`s it). */
  private refreshLaws(open = false): void {
    const view = this.lawView;
    if (!view || (!open && this.deps.panel.kind !== 'laws')) return;
    const key = this.laws.key(view);
    if (!open && key === this.lawKey) return;
    this.lawKey = key;
    this.deps.panel.showView('laws', this.laws.title(view), this.laws.rows(view));
    this.select(undefined);
  }

  /** Redraws an open Asks sheet when what it shows has changed (or `open`s it). Its levers go
   * out as commands for the next tick, applied at once while paused. */
  private refreshAsks(open = false): void {
    if (this.asks.draw(this.deps.panel, this.asksView, this.lawView?.colony, open))
      this.select(undefined);
  }

  /** Redraws an open Build sheet when what it shows has changed (or `open`s it). */
  private refreshBuild(open = false): void {
    const view = this.buildView;
    if (!view || (!open && (this.deps.panel.kind !== 'build' || threadHeld()))) return;
    const key = this.build.key(view);
    if (!open && key === this.buildKey) return;
    this.buildKey = key;
    this.deps.panel.showView('build', 'Stores', this.build.rows(view));
    this.select(undefined);
  }
}
