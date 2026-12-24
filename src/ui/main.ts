// The page entry: starts the worker and the renderer, asks for a snapshot once per screen frame
// (one request in flight), routes keys, and wires the title, arrival screen and panels.
import { contentHash } from '../content/index.ts';
import { startRenderer } from '../render/index.ts';
import {
  spawnSimWorker,
  type FromWorker,
  type PersonView,
  type TileView,
  type ToWorker,
} from '../worker/index.ts';
import { showArrival } from './arrival.ts';
import { finding, tapped } from './finding.ts';
import { HiddenTab } from './hiddentab.ts';
import { keepClear } from './insets.ts';
import { gameKey } from './keys.ts';
import { Hud, type PanelButton } from './hud.ts';
import { Orders } from './orders.ts';
import { testModeOn } from './testmode.ts';
import { Panel } from './panel.ts';
import { rollSeed } from './dice.ts';
import { Picker } from './picker.ts';
import { Saves } from './saves.ts';
import { Sheets } from './sheets.ts';
import { SpeedState } from './speed.ts';
import { showRegion } from './regionsheet.ts';
import { Stops } from './stops.ts';
import { OLD_SAVE, refusedNote, Title } from './title.ts';

const parent = document.getElementById('game');
const hudRoot = document.getElementById('hud');
if (!parent || !hudRoot) throw new Error('index.html is missing #game or #hud');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? 'ledger-1';
const site = params.get('site');
const debug = testModeOn(params); // test tools and developer readouts (testmode.ts)
const worker = spawnSimWorker(debug);
const send = (message: ToWorker): void => worker.postMessage(message);
let ready = false;
/** The level on screen (0 the surface), how many lie below, and which of them are reached. */
let [level, depth, worldTick] = [0, 0, 0];
let reached: boolean[] = [];
let [waiting, stopped, frame] = [false, false, 0];
let shown: TileView | undefined;
const orders = new Orders((message) => send(message));
/** The starting or loading screen is up until the next snapshot; other screens wait for a click. */
let covering = true;
/** The running world's valley and people, and whether the band has just arrived (P2.1). */
let place = '';
let people: readonly PersonView[] = [];
let green: Extract<FromWorker, { type: 'ready' }>['green']; // where the cart stopped (arrival)
let spot: { x: number; y: number } | undefined; // the green, for the map's list
let arriving = false;
/** The title screen while it is up (P2.1), waiting for a loaded save's first snapshot. */
let title: Title | undefined;
let titleWaits = false;
/** The title or the arrival screen covers the game: its bar and keys are hidden until closed. */
const cover = (on: boolean): void => void hudRoot.classList.toggle('covered', on);
const pace = new SpeedState(send, () => !stopped && ready && !saves.loading);
const setSpeed = pace.set;
pace.beforeRun = () => hud.time.decision.commit(); // a card's choice goes before time runs
const renderer = startRenderer(parent, {
  onHover: (tile) => hud.showTile(tile),
  onSelect: (tile) => {
    const person = renderer.personAt(tile.x, tile.y);
    const animal = person ? undefined : renderer.animalAt(tile.x, tile.y);
    if (animal !== undefined) return send({ type: 'animal', id: animal });
    if (!person && renderer.reeveAt(tile.x, tile.y)) return send({ type: 'reeve' });
    if (!person) return send({ type: 'inspect', ...tile, z: level });
    sheets.showPerson(person);
  },
});
hudRoot.replaceChildren();
const hud = new Hud(
  hudRoot,
  {
    setSpeed,
    jump: (span) => ready && !stopped && !saves.loading && void send({ type: 'jump', span }),
    command: (kind, data) => send({ type: 'command', tick: worldTick + 1, kind, data }),
    why: (id) => send({ type: 'why', id }),
    zoom: (direction) => renderer.zoomStep(direction),
    level: (direction) => setLevel(level + direction),
    surface: () => setLevel(0),
    names: (on) => renderer.showNames(on),
    green: () => (setLevel(0), spot && renderer.lookAt(spot.x, spot.y)),
    closePanel: () => closePanel(),
    reload: () => location.reload(),
    togglePanel: (kind) => (panel.kind === kind ? closePanel() : openPanel(kind)),
    dismissed: () => saves.dismissed(),
    stay: () => sheets.stay(),
    recapUp: () => panel.kind === 'recap',
    about: (id, below) => find.about(id, below, sheets.selected),
    face: (id) => sheets.face(id),
    stand: (id) => sheets.stand(id),
  },
  debug,
);
const panel = new Panel(
  hudRoot,
  {
    why: (id) => send({ type: 'why', id }),
    item: (id) => sheets.openItem(id),
    save: () => send({ type: 'save', auto: false }),
    exportLedger: () => send({ type: 'export', kind: 'ndjson' }),
    load: (meta) => void saves.load(meta),
    remove: (meta) => void saves.remove(meta),
    test: (tile, kind, arg) => orders.give(tile, kind, worldTick + 1, arg),
    sendBack: (tile, id, kind) => orders.give(tile, kind, worldTick + 1, id),
    setStock: (good, level) =>
      send({ type: 'command', tick: worldTick + 1, kind: 'setStock', data: { good, level } }),
    go: (tile, z) => {
      setLevel(z);
      if (level === z) send({ type: 'inspect', x: tile.x, y: tile.y, z });
    },
    newGame: (next) => roll(next),
    chronicle: () => sheets.chronicle(),
    trips: () => send({ type: 'trips' }),
    showAt: (x, y) => find.focus(x, y),
    person: (id) => sheets.known(id),
    whose: (line) => sheets.whose(line),
    page: (kind) => openPanel(kind),
    close: () => closePanel(),
    tapped: (of) => tapped(renderer, of),
    opened: () => hud.time.decision.fold(),
  },
  debug,
);
const stops = new Stops(panel, (settings, pauseWords) => {
  send({ type: 'setStops', stops: settings });
  hud.time.pauseKinds(pauseWords);
});
const find = finding(renderer, panel, (z) => setLevel(z, true));
const sheets = new Sheets({
  root: hudRoot,
  menu: hud.menu.root,
  panel,
  send,
  tick: () => worldTick,
  place: () => place,
  lines: () => saves.ledger,
  show: (x, y, z, keep) => {
    if (!keep) closePanel();
    setLevel(z, keep);
    renderer.lookAt(x, y);
    renderer.mark({ x, y });
  },
  opened: () => (hud.fold(), hud.showPanel(panel.kind)),
  drawPeople: (list) => renderer.setPeople(list),
  speed: setSpeed,
  asks: (waiting) => hud.menu.asks(waiting),
  ...find,
});
keepClear(renderer, hudRoot, hud.bar);
stops.more = (again) => sheets.recapRows(again);
const picker = new Picker(hudRoot, {
  settle: (chosen) => {
    // A reload comes straight back to this valley; New game or a new seed opens the picker again.
    const url = `?seed=${encodeURIComponent(seed)}&site=${chosen}${debug ? '&debug' : ''}`;
    history.replaceState(null, '', url);
    picker.hide();
    hud.showScreen('Waking the valley', 'Settling the band in the valley.');
    send({ type: 'settle', site: chosen });
  },
  roll: (next) => roll(next),
});
const roll = (next: string): void => void (location.search = `?seed=${encodeURIComponent(next)}`);
const saves = new Saves({
  seed,
  renderer,
  hud,
  panel,
  send,
  speed: () => pace.speed,
  setSpeed,
  running: () => ready && !stopped,
});

function setLevel(z: number, keep = false): void {
  if (!ready || z < 0 || z > depth || z === level) return;
  level = z;
  if (!keep) closePanel();
  renderer.setLevel(z);
  hud.showLevel(z, depth, reached);
}

function openPanel(kind: PanelButton): void {
  hud.fold();
  renderer.mark(undefined);
  if (kind === 'ledger') panel.ledger.show(saves.ledger);
  else if (kind === 'region') send({ type: 'region' });
  else if (kind === 'stock') panel.showStock();
  else if (kind === 'stops') stops.show();
  else if (kind !== 'saves') sheets.open(kind);
  else void saves.showList();
  hud.showPanel(kind);
}

function closePanel(): void {
  panel.hide();
  sheets.closed();
  renderer.mark(undefined);
  hud.showPanel(undefined);
}

worker.onmessage = (e: MessageEvent<FromWorker>) => {
  const message = e.data;
  try {
    if (message.type === 'ready') {
      renderer.setMapSize(message.width, message.height, message.green);
      ready = true;
      depth = message.depth;
      [reached, level] = [[], 0];
      orders.clear();
      hud.showLevel(0, depth, []);
      place = message.place;
      people = message.people;
      green = message.green;
      arriving = message.from === 'seed' && message.fresh && people.length > 0;
      sheets.setPeople(people, message.seed);
      // A loaded world starts paused, like a new one.
      pace.reset();
      hud.reset();
      if (message.from === 'save') {
        closePanel();
        saves.loaded();
        covering = true;
        hidden.loaded();
      }
    } else if (message.type === 'snapshot') {
      waiting = false;
      worldTick = message.tick;
      orders.snapshot(panel.kind === 'tile' ? shown : undefined);
      reached = message.reached;
      renderer.applyChunks(message.chunks, message.river.floodLine);
      renderer.movePeople(message.walkers, message);
      if (message.animals) renderer.setAnimals(message.animals);
      renderer.setReeve(message.reeve);
      renderer.setFight(message.fight);
      if (message.finds) renderer.setFinds(message.finds);
      // The worker changes speed itself (a jump ends, a line stops play); the bar follows it.
      pace.snapshot(message);
      sheets.snapshot(message);
      renderer.setGoods(message.goods, message);
      if (message.build) ((spot = message.build.green), renderer.setBuild(message.build));
      panel.setStock(message.stock, message.leftovers);
      renderer.setAura(message.aura);
      hud.showLevel(level, depth, reached);
      hud.fps = Math.round(renderer.fps());
      if (debug) hud.showTiming(message.timing);
      const { mood, charter } = message.law.colony;
      hud.showClock({ ...message, mood, name: charter?.name ?? place });
      hud.map.setBell(message.law.bell.ringing);
      saves.seen(message.tick);
      const date = `Day ${message.clock.day} of ${message.clock.monthName}, Year ${message.clock.year}`;
      if (title && titleWaits) {
        titleWaits = false;
        title.ready(place, date);
      }
      if (arriving) {
        arriving = false;
        cover(true);
        showArrival(hudRoot, { place, date, people, green }, () => cover(false), lookAgain);
      }
      if (covering && !saves.loading) {
        hud.hideScreen();
        covering = false;
      }
    } else if (message.type === 'events') {
      saves.addLines(message.batch);
      orders.lines(message.batch);
      sheets.lines(message.batch);
    } else if (message.type === 'inspected') {
      // A reply about a level the player has since left, or a page closed since, is dropped.
      if (message.tile?.z === level && (!message.again || panel.kind === 'tile')) {
        shown = message.tile;
        if (!sheets.town.inspected(message.tile))
          panel.showTile(message.tile, depth, orders.noticeFor(message.tile));
        hud.fold();
        hud.showPanel(panel.kind);
      }
    } else if (message.type === 'item') sheets.tapped.showItem(message.item);
    else if (message.type === 'animalPage') sheets.tapped.showAnimal(message.page);
    else if (message.type === 'reevePage') sheets.tapped.showReeve(message.page);
    else if (message.type === 'trips') panel.ledger.showTrips(message.trips);
    else if (message.type === 'picker') {
      hud.hideScreen();
      picker.show(message);
    } else if (message.type === 'region') showRegion(panel, message);
    else if (message.type === 'causes') hud.time.causes(message, panel.showCauses(message));
    else if (message.type === 'loadRefused' && !ready) {
      // The save no longer loads: the title offers New game alone and says why; a reload begins afresh.
      saves.loading = false;
      titleWaits = false;
      if (title) title.empty(message.old ? OLD_SAVE : refusedNote(message.reason));
      else begin();
    } else if (message.type === 'error') {
      fail(message.message);
      // The last good copy goes to the rescue slot; the screen then says which day it keeps.
      void saves.rescue(message).then((kept) => kept && hud.showError(message.message, kept));
    } else {
      saves.handle(message);
    }
  } catch (error) {
    // The worker has marked these chunks as sent, so a drawing failure must stop the game too.
    fail(error instanceof Error ? error.message : String(error));
  }
};
worker.onerror = (e) => fail(e.message || 'The simulation worker failed to start.');

function fail(message: string): void {
  stop();
  hud.showError(message);
}

function tick(): void {
  if (ready && !waiting && !stopped) {
    waiting = true;
    pace.requested();
    send({ type: 'requestSnapshot' });
  }
  frame = requestAnimationFrame(tick);
}

function stop(): void {
  stopped = true;
  saves.stop();
  cancelAnimationFrame(frame);
  worker.terminate();
}

/** The arrival's Look elsewhere: the world is made again, so its ledger comes afresh. */
function lookAgain(): void {
  saves.loaded();
  send({ type: 'lookAgain' });
}
const onKey = (e: KeyboardEvent): void =>
  gameKey(e, hudRoot!, {
    close: () => (hud.fold(), closePanel()),
    pause: pace.toggle,
    speed: setSpeed,
    zoom: (direction) => renderer.zoomStep(direction),
    level: (d) => (debug || reached[level + d - 1] || level + d === 0) && setLevel(level + d),
  });

const hidden = new HiddenTab(
  pace,
  send,
  () => saves.autosave(),
  () => !stopped,
);

// A page kept in the back-forward cache keeps its worker; only a real unload stops it.
const onPageHide = (e: PageTransitionEvent): void => {
  if (!e.persisted) stop();
};

addEventListener('keydown', onKey);
addEventListener('pagehide', onPageHide);
document.addEventListener('visibilitychange', hidden.changed);
import.meta.hot?.dispose(() => {
  stop();
  removeEventListener('keydown', onKey);
  removeEventListener('pagehide', onPageHide);
  document.removeEventListener('visibilitychange', hidden.changed);
  renderer.destroy();
});

function begin(): void {
  send({ type: 'init', seed: site ? `${seed}/${site}` : seed, contentHash });
}

// Opening the bare link shows the title (P2.1): the newest save loads behind it, dimmed, and
// Continue lifts the title; New game rolls a dice seed (6W) and opens its region map. Reloading a
// settled valley continues its newest save at once; a seed on its own opens the picker afresh.
if (!params.has('seed')) {
  cover(true);
  title = new Title(hudRoot, {
    continue: () => {
      title?.hide();
      title = undefined;
      cover(false);
    },
    newGame: () => roll(rollSeed()),
  });
}
if (!params.has('seed') || site) {
  void saves.latest(site ? `${seed}/${site}` : undefined).then((save) => {
    if (!save) return title ? title.empty() : begin();
    const at = /^(.+)\/([1-9])$/.exec(save.seed);
    const keep = debug ? '&debug' : '';
    if (at)
      history.replaceState(null, '', `?seed=${encodeURIComponent(at[1]!)}&site=${at[2]}${keep}`);
    saves.loading = true;
    titleWaits = !!title;
    if (title) title.loading();
    else hud.showScreen('Continuing', `${save.seed}, where it was last saved.`);
    send({ type: 'load', save });
  });
} else begin();
frame = requestAnimationFrame(tick);
