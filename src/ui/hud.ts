// The heads-up display over the map: the top line (the valley's name, the date and hour, the weather
// and the mood), the round time buttons, the map's buttons (maptools.ts), the menu (menu.ts), the
// tile readout, a debug line, and the starting, loading and error screens. Shows what it is given;
// it computes no game rule (GAME-02).
import type {
  ClockView,
  DangersView,
  JumpEndView,
  JumpSpan,
  JumpView,
  LandingsView,
  MoodView,
  RiverView,
  Speed,
  TimingView,
  WeatherView,
} from '../worker/index.ts';
import { DangerLine, type DangerActions } from './dangerline.ts';
import { el } from './dom.ts';
import { MapTools, type MapActions } from './maptools.ts';
import { Menu } from './menu.ts';
import type { PanelKind } from './panel.ts';
import { TimeBar, type TimeActions } from './timebar.ts';

/** The pages the bar, the menu and the map's buttons open. */
export type PanelButton =
  | 'ledger'
  | 'asks'
  | 'work'
  | 'build'
  | 'laws'
  | 'stock'
  | 'saves'
  | 'region'
  | 'dawn'
  | 'town'
  | 'river'
  | 'stops'
  | 'alerts'
  | 'people';

export interface HudActions
  extends
    Pick<TimeActions, 'command' | 'why' | 'about' | 'face' | 'stand' | 'recapUp'>,
    DangerActions,
    Omit<MapActions, 'book' | 'opened' | 'bell'> {
  setSpeed(speed: Speed): void;
  /** Jump ahead (V-191): to the next Pause or Slow line, or a month, a season or a year. */
  jump(span: JumpSpan): void;
  reload(): void;
  /** Opens a panel, or closes it if it is the one showing. */
  togglePanel(kind: PanelButton): void;
  /** Closes the page that is up. */
  closePanel(): void;
  /** The player closed a screen with its "dismiss" button. */
  dismissed(): void;
  /** Stay here, after a jump stopped early: the recaps it passed wait in the Chronicle. */
  stay(): void;
}

export class Hud {
  /** The valley's name and the date and hour; a tap opens the valley's page. */
  private readonly title = el('button', {
    type: 'button',
    class: 'valleyname',
    'data-testid': 'top-line',
  });
  private readonly name = el('b', { class: 'vname', 'data-testid': 'valley-name' });
  private readonly clock = el('span', { class: 'clock', 'data-testid': 'clock' });
  /** The colony's mood in a word (P6.6), after the weather; it opens the valley's page. */
  private readonly mood = el('button', {
    type: 'button',
    class: 'moodword',
    'data-testid': 'mood',
    hidden: '',
  });
  /** The weather words open the River sheet; Spate, Flood or Storm (6F Slice 8, V-306) joins them
   * behind a "!", and is hidden while the river is only high. */
  private readonly riverPlate = el('span', {
    class: 'riverplate',
    'data-testid': 'river-plate',
    hidden: '',
  });
  private readonly skyWords = el('span', { class: 'skywords' });
  private readonly sky = el('button', {
    type: 'button',
    class: 'moodword skyword',
    'aria-pressed': 'false',
    'data-testid': 'sky',
  });
  /** How deep the level on screen lies, before the weather; empty on the surface. */
  private readonly depth = el('span', { class: 'where', hidden: '' });
  /** ❚❚, the speed and » with its tray, and the jump line (V-191). */
  readonly time: TimeBar;
  /** The map's round buttons, their lists, and the level and zoom buttons. */
  readonly map: MapTools;
  /** The five words at the foot (play.ts places them). */
  readonly menu: Menu;
  /** What threatens now, under the weather, and the patch that points to it (P8 Slice 10). */
  readonly dangers: DangerLine;
  /** The level on screen. */
  private z = 0;
  private readonly readout = el('div', { class: 'hud readout', hidden: '' });
  /** fps and tick, for developers only (`?debug` in the URL); the smoke reads its data fields. */
  private readonly debug = el('div', { class: 'hud debug', 'data-testid': 'debug', hidden: '' });
  /** The bar along the top; the camera keeps the map clear of it. */
  readonly bar = el('div', { class: 'hud bar' });
  /** Over the news and the map, above the menu: the jump line and the time cards. */
  private readonly over = el('div', { class: 'hud over' });
  private readonly screen = el('div', { class: 'screen' });
  private timing = '';
  /** Frames per second the renderer measured, shown on the debug line. */
  fps = 0;

  /** Test mode is on: the bar says so by the valley's name. */
  private readonly testMode: boolean;

  constructor(root: HTMLElement, actions: HudActions, debug = false) {
    const bar = this.bar;
    this.testMode = debug;
    // iOS Safari applies :active (the pressed plate) only when the page listens for touches.
    document.addEventListener('touchstart', () => {}, { passive: true });
    this.debug.hidden = !debug;
    const stops = () => actions.togglePanel('stops');
    const alerts = () => actions.togglePanel('alerts');
    this.time = new TimeBar({ ...actions, stops, alerts, opened: () => this.map.fold() });
    this.map = new MapTools({
      ...actions,
      book: (page) => actions.togglePanel(page),
      bell: (on) => actions.command('ringBell', { on: on ? 1 : 0 }),
      opened: () => this.time.fold(),
    });
    this.menu = new Menu((kind) => (kind ? actions.togglePanel(kind) : actions.closePanel()));
    const head = el('span', { class: 'vhead' });
    head.append(this.name);
    if (debug) head.append(el('span', { class: 'testbadge', 'data-testid': 'test-badge' }, 'TEST'));
    this.title.append(head, this.clock);
    this.sky.append(this.riverPlate, this.skyWords);
    for (const b of [this.title, this.mood])
      b.addEventListener('click', () => actions.togglePanel('town'));
    this.sky.addEventListener('click', () => actions.togglePanel('river'));
    const under = el('div', { class: 'skyline' });
    under.append(this.depth, this.sky, this.mood);
    const words = el('div', { class: 'topline' });
    this.dangers = new DangerLine(actions);
    words.append(this.title, under, this.dangers.root);
    bar.append(words, this.time.group, this.time.tray, this.time.decision.root);
    this.over.append(this.time.line, this.time.told, this.time.card);
    const { root: buttons, levels, zoom, unreached } = this.map;
    this.screen.addEventListener('click', (e) => {
      const action = (e.target as HTMLElement).dataset['action'];
      if (action === 'reload') actions.reload();
      else if (action === 'dismiss') {
        this.hideScreen();
        actions.dismissed();
      }
    });
    root.append(this.dangers.edge, unreached, buttons, levels, zoom, bar, this.readout, this.debug);
    root.append(this.over, this.screen);
    this.showScreen('Waking the valley', 'Making the world and its 250 years of history.');
  }

  showClock(s: {
    clock: ClockView;
    tick: number;
    speed: Speed;
    at: number;
    weather?: WeatherView;
    skipping?: boolean;
    mood?: MoodView;
    jump?: JumpView;
    jumpEnd?: JumpEndView;
    landings: LandingsView;
    /** The valley's name: its own or its charter's (V-242), else the place's. */
    name: string;
    /** The river's plate and sheet (6F Slice 8). */
    river?: RiverView;
    dangers: DangersView;
    card?: NonNullable<Parameters<TimeBar['show']>[0]['card']>;
  }): void {
    const { clock, tick, at, weather, mood } = s;
    const pad = (n: number) => String(n).padStart(2, '0');
    if (this.name.textContent !== s.name) this.name.textContent = s.name;
    this.clock.replaceChildren(
      `${clock.day} ${clock.monthName}, Year ${clock.year} · `,
      el('span', { class: 'time' }, `${pad(clock.hour)}:${pad(clock.minute)}`),
    );
    if (weather) this.showSky(`${weather.words}, ${weather.temperature} °C`, s.river?.plate);
    if (mood) {
      this.mood.hidden = false;
      this.mood.dataset['rank'] = String(mood.rank);
      this.mood.textContent = mood.word;
      this.mood.setAttribute('aria-label', `The colony's mood: ${mood.word}`);
    }
    this.dangers.show(s.dangers, tick, this.z);
    this.time.show({ ...s, skipping: s.skipping ?? false });
    this.debug.dataset['tick'] = String(tick);
    this.debug.dataset['at'] = String(Math.round(at));
    this.debug.textContent = `${this.fps} fps · tick ${tick}${this.timing}`;
  }

  /** The weather, and the river's plate: its word, or hidden. */
  private showSky(words: string, plate: RiverView['plate']): void {
    this.skyWords.textContent = words;
    this.sky.setAttribute('aria-label', `${plate ? `${plate.label}. ` : ''}${words}: the river`);
    this.riverPlate.hidden = !plate;
    if (this.riverPlate.textContent === (plate?.word ?? '')) return;
    this.riverPlate.textContent = plate?.word ?? '';
    if (plate) this.riverPlate.title = plate.label;
  }

  /** The worker's tick timing for the debug line (P2.0): mean and p95 ms, and the slowest system. */
  showTiming(t: TimingView): void {
    // Ticks take microseconds before colonists arrive; the browser's clock is coarse below 0.1 ms.
    const ms = (n: number) => n.toFixed(3);
    const slowest = t.slowestMs > 0 ? ` · slowest ${t.slowest} ${ms(t.slowestMs)}` : '';
    this.timing = t.slowest ? ` · ${ms(t.mean)} ms/tick, p95 ${ms(t.p95)}${slowest}` : '';
  }

  showTile(tile: { x: number; y: number; ground: string } | undefined): void {
    this.readout.hidden = !tile;
    if (tile)
      this.readout.replaceChildren(
        'Tile ',
        el('b', {}, `${tile.x}, ${tile.y}`),
        ` · ${tile.ground}`,
      );
  }

  /** Level `z` of `depth` is on screen (0 the surface); `reached` says which below have tiles. */
  showLevel(z: number, depth: number, reached: readonly boolean[]): void {
    this.z = z;
    this.depth.hidden = z === 0;
    this.depth.textContent = `${z} level${z > 1 ? 's' : ''} down`;
    this.map.showLevel(z, depth, reached, this.testMode);
  }

  /** A world began or loaded: no stop card or level buttons from the last one. */
  reset(): void {
    this.time.reset();
    this.dangers.reset();
    this.map.reset();
  }

  /** Folds every list that hangs open: the speeds, Jump ahead, the book's and the map's. */
  fold(): void {
    this.time.fold();
    this.map.fold();
  }

  /** Marks which page is up on the button that opens it. */
  showPanel(kind: PanelKind | undefined): void {
    this.menu.show(kind);
    this.time.turned(kind);
    this.map.showPage(kind);
    this.sky.setAttribute('aria-pressed', String(kind === 'river'));
  }

  hideScreen(): void {
    this.screen.hidden = true;
  }

  /** The engine stopped; `kept` names the day the rescue save holds, once it is written. */
  showError(message: string, kept?: string): void {
    const words = "Something broke in the valley's own reckoning, not in anything you did.";
    const rescue = kept ? ` Your game up to ${kept} is kept as a rescue save in Saves.` : '';
    this.showScreen('The simulation stopped', `${words}${rescue}`, ['Reload', 'reload'], message);
  }

  /** A screen over the game; the optional button reloads the page or just closes the screen; `bug`
   * is what a bug report needs, on a stopped simulation, with the valley in sight above. */
  showScreen(
    title: string,
    detail: string,
    button?: [string, 'reload' | 'dismiss'],
    bug?: string,
  ): void {
    const page = el('div', { class: bug ? 'hung' : 'words' });
    page.append(el('b', {}, title), el('p', {}, detail));
    if (bug) page.append(el('p', { class: 'bug' }, `For a bug report: ${bug}`));
    if (button) page.append(el('button', { type: 'button', 'data-action': button[1] }, button[0]));
    this.screen.classList.toggle('stopped', !!bug);
    this.screen.replaceChildren(page);
    this.screen.hidden = false;
  }
}
