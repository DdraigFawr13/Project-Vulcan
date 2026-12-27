// The messages between the page and the simulation worker (docs/ARCHITECTURE.md "Worker protocol").
// Speed and pause are worker settings, not game commands, so they never enter the command log.
// Saving, exporting and the inspector's questions only read the world: answering them never
// steps it, writes a ledger line or draws from an RNG stream.
import type { HomeView, MagicSection, PersonView, WalkerView } from './protocol-people.ts';
import type { AsksView } from './protocol-asks.ts';
import type { LifeView } from './protocol-lives.ts';
import type { Command, EventData } from '../engine/index.ts';
import type { RegionView, ValleyPreview } from './protocol-region.ts';
import type { SaveFile } from './save.ts';
import type { GoodsView, ItemView, StockView, StoreView, WorksView } from './protocol-goods.ts';
export type { GoodsView, ItemView, Spot3, StockView } from './protocol-goods.ts';
import type { HoursView, LawView } from './protocol-law.ts';
export type { AnswerView, HoursView, LawView, StrangersLawView } from './protocol-law.ts';
export type {
  HealthView,
  NeedView,
  PersonView,
  StrangerView,
  WalkerView,
} from './protocol-people.ts';
import type { AnimalPage, AnimalView, LeftoversView } from './protocol-wild.ts';
import type { AuraView, FindMark, FindView, TripsView, WeatherView } from './protocol-land.ts';
import type { RegionDetail, ReevePage, ReeveView } from './protocol-lord.ts';
import type { RaidView } from './protocol-raid.ts';
import type { DangerPage, DangersView } from './protocol-danger.ts';
export type { AnimalPage, AnimalView, LeftoversView } from './protocol-wild.ts';
import type {
  BuildView,
  FieldView,
  HouseView,
  PieceView,
  PlaceView,
  PlanView,
  RoomView,
  ShaftView,
} from './protocol-build.ts';
import type {
  CardView,
  JumpSpan,
  JumpEndView,
  JumpView,
  LandingsView,
  RecapSettings,
  RecapView,
  Speed,
  StopSettings,
  TimingView,
} from './protocol-time.ts';

export type ToWorker =
  /** A plain seed rolls its region and offers its valleys (`picker`); a valley seed
   * (`<seed>/<n>`) begins that valley at once. */
  | { type: 'init'; seed: string; contentHash: string }
  /** Begins valley `site` (1 to 3) of the region on offer. */
  | { type: 'settle'; site: number }
  /** Asks for the running world's region map (the Region panel); a plain-seed world has none. */
  | { type: 'region' }
  /** Starts from a save; one that fails its check is refused (`loadRefused`), world untouched. */
  | { type: 'load'; save: unknown }
  | { type: 'command'; tick: number; kind: string; data?: EventData }
  /** Whether the page opened in test mode; until it says so, test tools are refused (V-041). */
  | { type: 'testMode'; on: boolean }
  /** Any speed, pause included, also ends a jump. */
  | { type: 'setSpeed'; speed: Speed }
  /** What each stop kind does (V-191): the page's device setting, sent at start and on change. */
  | { type: 'setStops'; stops: StopSettings }
  /** Which recaps pause play at a running speed (V-191): the page's device switches. */
  | { type: 'setRecaps'; recaps: RecapSettings }
  | { type: 'setPins'; people: number[] } // this device's pins, newest first (8U Slice 3)
  | { type: 'setFollow'; person?: number } // whom this device follows (8P Slice 6)
  /** On arrival, once, before the first tick: the band takes the cart to its second green. */
  | { type: 'lookAgain' }
  /** Jump ahead (V-191): as fast as the device allows, every tick run, then pause. */
  | { type: 'jump'; span: JumpSpan }
  /** The page asks once per screen frame, with at most one request waiting. */
  | { type: 'requestSnapshot' }
  /** The running world as a save; `auto` and `standby` (the tab-close copy) are echoed back. */
  | { type: 'save'; auto: boolean; standby?: boolean }
  /** The whole ledger as NDJSON. */
  | { type: 'export'; kind: 'ndjson' }
  /** The inspector: one tile's record on level `z` (0 surface, 1 to 4 below) and its last line;
   * `again` for the page already up, so its answer never opens one closed meanwhile. */
  | { type: 'inspect'; x: number; y: number; z?: number; again?: true }
  /** "why?": a ledger line's causes back to the world's first line. */
  | { type: 'why'; id: number }
  | { type: 'life'; person: number } // a person's life page (8P Slice 6)
  /** The item page (P4.6): one tool or ingot stack and where it came from. */
  | { type: 'item'; id: number }
  | { type: 'animal'; id: number } // the page of an animal tapped on the map (Bundle 2)
  | { type: 'raid'; id: number } // of a raider or their camp (P8 Slice 5)
  | { type: 'danger'; id: number; again?: true } // its page; 0: the list; `again`: a fresh copy
  | { type: 'reeve' } // of the lord's reeve (6C Slice 4)
  /** The Ledger's Trips tab (6W Slice 6) and its Legends (P8 Slice 11). */
  | { type: 'trips' | 'legends' }
  | { type: 'tale'; id: number }; // a tale's page (P8 Slice 11)

/** The clock as the page shows it; the worker computes it from the tick and the content calendar. */
export interface ClockView {
  year: number;
  monthName: string;
  day: number;
  hour: number;
  minute: number;
  season: string;
  dawn: number; // today's first light and dusk in hours (P5.13), for the night's shade
  dusk: number;
}

/** One changed 16 by 16 chunk: its origin, level, size and terrain indices, row by row
 * (transferred). */
export interface ChunkView {
  x: number;
  y: number;
  /** 0 for the surface, 1 to 4 for the levels below. */
  z: number;
  w: number;
  h: number;
  tiles: Uint8Array;
  /** 0 for a bare tile, else 1 + an index into content `features`. */
  features: Uint8Array;
  /** 1 where the rock is snow-capped; always 0 below the surface. */
  snow: Uint8Array;
  /** 1 where still water is frozen over; always 0 below the surface. */
  ice: Uint8Array;
  /** What is built on each tile (P3.1): 0 for nothing, else 1 + an index into content
   * `buildings.parts`; always 0 below the surface. */
  built: Uint8Array;
  /** 1 where the tile is known (V-030); all 1 on the surface. */
  known: Uint8Array;
  /** Surface only (Bundle 2): 1 where snow lies on the ground. */
  snowLie: Uint8Array;
  /** Surface only: 0, or 1 + an index into content `wild.prints` for the print on the tile. */
  printKind: Uint8Array;
  /** Hours since the print was laid (0 to 255), and the way its maker went (0 n to 7 nw). */
  printAge: Uint8Array;
  printDir: Uint8Array;
  /** Surface only (P5.10): how worn the ground is, 0 to the number of wear stages. */
  worn: Uint8Array;
  /** Surface only (6F Slice 8): 1 where flood water stands on dry ground, plus 2 for silt. */
  flood: Uint8Array;
}

/** A ledger line as the page shows it: the worker fills the text from content templates. */
export interface LedgerLine {
  id: number;
  tick: number;
  type: string;
  text: string;
  causes: number[];
  /** Whether "why?" has more to say than "the world began": false for world-generation lines. */
  why: boolean;
  clock: ClockView;
  /** An older line whose day is sealed: the "why?" chain and the tile's last change end here. */
  older?: true;
  /** Who the line is about (person ids), for a person's Ledger tab (P2.6). */
  actors?: number[];
  of?: number; // the one followed, whose moment this is
  /** A notable line (content `events`): an alert, and play reacts as its stop kind is set. */
  notable?: true;
  dire?: true; // an alert of a death or an attack: it heads the news (8P Slice 6)
  ends?: number[]; // the end of a danger: its own attack lines, which it takes the lead from
  /** A notable line about someone: where they stood when sent, in words ("at the camp"), for Show. */
  where?: { x: number; y: number; z: number; words: string };
  /** A spell line's school (gift.json `sheet.marked`, P7 S5, V-338); none for magic seen. */
  mark?: string;
  /** The choice it is the first result of its kind from (8P S3, V-395): "Because you chose …". */
  chose?: string;
}

/** One tile as the inspector shows it. */
export interface TileView {
  x: number;
  y: number;
  /** 0 for the surface, 1 to 4 below. */
  z: number;
  ground: string;
  /** Surface only, like elevation and fertility. */
  biome?: string;
  /** Metres above the sea. */
  elevation?: number;
  /** 0 to 100. */
  fertility?: number;
  /** The tile straight below: its ground, or that its level is not reached; absent on the deepest. */
  below?: string;
  /** The body of water the tile belongs to, e.g. "the river, flowing to the east edge". */
  water?: string;
  /** Whether the tile's water can be drunk; absent on dry land. */
  drinkable?: boolean;
  /** How the tile's water can be crossed, e.g. "can be waded"; absent on dry land. */
  crossing?: string;
  /** Surface only: degrees C at the tile today, colder with height. */
  temperature?: number;
  /** Surface water only: "frozen over" or "open water". */
  ice?: string;
  /** The tile's aura, e.g. "78, Mind (a spot: the still middle of a deep lake)" or "6 (faint)". */
  aura?: string;
  /** What grows or lies on the tile, with its yield: "ash (25 logs)", "copper vein (20 …)". */
  feature?: string;
  /** Where stairs or a shaft on the tile lead to a reached level; absent with no way up or down. */
  ways?: { up: boolean; down: boolean };
  chunkX: number;
  chunkY: number;
  /** The chunk's version: how many times a tile in it has been changed, plus one. */
  version: number;
  /** The line that last changed the tile, or its older record once its day is sealed. */
  changedBy?: LedgerLine;
  /** What lies on the tile (P2.4), e.g. "logs × 25", each with the line that made or brought it. */
  goods?: { text: string; made?: LedgerLine; item?: number }[];
  /** Part of a store (the home store or a store of a kind, 5B Bundle 1): its name, what it takes,
   * how full it is, and the lines that set it up (or sited it) and built it. */
  store?: StoreView;
  /** Test mode (`?debug`): a tree is marked here, a tree could be, or the store could take it. */
  marked?: true;
  tree?: true;
  open?: true;
  /** A part planned, built or to come down here (P3.1): see `PlanView`. */
  plan?: PlanView;
  /** The house or room this tile is part of (P3.7). */
  house?: HouseView;
  /** The room walls and a door close in around this tile (P3.3). */
  room?: RoomView;
  /** A piece of furniture planned or standing here (P3.4). */
  piece?: PieceView;
  /** Magic here (P7 S9, V-364): a circle or standing stone, a blessed row, a raised beast by the
   * door, the still; dark-path sections are the player's alone and tagged Secret or Known. */
  magic?: MagicSection[];
  /** The field this tile is part of (P4.7). */
  field?: FieldView;
  /** The smelter, charcoal clamp or smithy here (Bundle 3). */
  works?: WorksView;
  /** The shaft plan on this tile (Bundle 2). */
  shaft?: ShaftView;
  /** Prints lying here (Bundle 2): "paw prints, about 3 hours old, heading south-east", and how
   * long before they are gone. */
  prints?: string;
  fade?: string;
  /** Snow lies on the tile, with the rule that takes it off. */
  snowLies?: string;
  /** Worn ground (P5.10): "a bare track, walked about 9 times a day". */
  worn?: string;
  /** The road the tile is part of: "the green to the field, laid Day 12 of Highsun", or while
   * planned "being laid; why here: the most worn stretch of the way from ...". */
  road?: string;
  flood?: [key: string, value: string][]; // the river's flats (6F Slice 8): floodtile.ts
  landwork?: [key: string, value: string][]; // works on the land (6F Slice 8): landworks.ts
  /** A grave or a burial-ground tile (P5.8). */
  place?: PlaceView;
  /** The page of the pasture, fold, hay meadow or rick this tile is part of (Bundle 3). */
  pasture?: AnimalPage;
  /** Surface nobody has seen (6W Slice 6): the page says only "not yet seen". */
  unseen?: true;
  /** The found place flagged here (6W Slice 6). */
  find?: FindView;
  /** The player's dark mark here (6E Slice 5 part 2): its words and line. */
  dark?: { text: string; known: boolean; line?: LedgerLine };
  /** A mark on the land here (6E Slice 8): its title, what it is, what it does, its line. */
  landMark?: { title: string; text: string; does?: string; line?: LedgerLine; tale?: number };
}

/** Yesterday's tally (P2.9): the date, logs felled, items carried into the store, berries
 * picked and food eaten; and the store now: its food, the days that lasts everyone at full plates,
 * and, with none left, the line where the last was eaten. */
export interface YesterdayView {
  day: number;
  month: string;
  year: number;
  felled: number;
  hauled: number;
  picked: number;
  eaten: number;
  food: number;
  days: number;
  why?: number;
}

export type FromWorker =
  | {
      type: 'ready';
      /** Whether the world began from a seed or was loaded from a save. */
      from: 'seed' | 'save';
      seed: string;
      contentHash: string;
      width: number;
      height: number;
      /** How many levels lie below the surface. */
      depth: number;
      /** The valley's name, or the seed for a world without a region. */
      place: string;
      /** Whether the world has not yet run a tick: the band has just arrived. */
      fresh: boolean;
      people: PersonView[];
      /** Why the band chose its green, if it may still be sent back (once), and its tile. */
      green?: { text: string; again: boolean; x: number; y: number };
    }
  | {
      type: 'snapshot';
      tick: number;
      /** The worker's clock (ms) up to which `tick` is run, so a rate can be timed without the
       * page's lag; not when it was sent, as an overdue wake's ticks may be unrun. */
      at: number;
      speed: Speed;
      rate: number; // game minutes a second now: the speed's, fewer while a fight goes on
      /** Jumping ahead (`jump` says where to); ends paused. */
      skipping: boolean;
      jump?: JumpView;
      /** The jump that ended since the last snapshot, once. */
      jumpEnd?: JumpEndView;
      landings: LandingsView;
      card?: CardView; // the newest open decision card (8P Slice 2)
      /** The colony's day (P2.5): work from and until, and bedtime, in whole hours; since P4.8 the
       * hours the work-hours law sets this season. */
      day: HoursView;
      /** The Laws page (P4.8). */
      law: LawView;
      /** The Asks sheet and its red count (6C Slice 4). */
      asks: AsksView;
      town: import('./protocol-town.ts').TownView; // the stage, town and hall pages (6D Slice 4)
      river: import('./protocol-land.ts').RiverView; // the river plate and sheet (6F Slice 8)
      clock: ClockView;
      /** Chunks changed since the last snapshot, on every reached level; the first one after
       * `ready`, and the first after a level is reached, carry all of that level's. */
      chunks: ChunkView[];
      /** Which levels below have been reached, index 0 for level 1. */
      reached: boolean[];
      weather: WeatherView;
      /** Every aura spot so far, on any reached level. */
      aura: AuraView[];
      /** Tick timing over the last 1,000 ticks run (P2.0), for the `?debug` line. */
      timing: TimingView;
      /** Everyone's place now (P2.3). */
      walkers: WalkerView[];
      quiet?: LedgerLine[]; // the followed one's moments that made no alert (followview.ts)
      band?: number[]; // everyone's place in the band (bandview.ts), when it changed
      homes?: HomeView[]; // who sleeps where (homesview.ts), when it changed
      /** The live animals on the surface, only when one has moved since the last snapshot. */
      animals?: AnimalView[];
      reeve?: ReeveView; // the lord's reeve while he is in the valley (6C Slice 4)
      raid?: RaidView; // raiders in the valley and their camp (P8 Slice 5)
      dangers: DangersView;
      fight?: import('./protocol-wild.ts').FightView; // the fight on the map and blood (P8 S3 p4)
      /** The flags on found places, when they changed (6W Slice 6). */
      finds?: FindMark[];
      /** The Stock sheet's Leftovers block and the game and fish counted as food. */
      leftovers: LeftoversView;
      /** Items, the store and marks (P2.4). */
      goods: GoodsView;
      stock: StockView[];
      /** A shaft is planned or dug and not sent back: the Work sheet's Mining row shows. */
      mining: boolean;
      /** The Build sheet's view (P3.7), when changed. */
      build?: BuildView;
      /** Everyone again, when someone came, stayed or left (P5.9). */
      people?: PersonView[];
      /** The day before's tally for the dawn page (P2.9); none on the first day. */
      yesterday?: YesterdayView;
      /** Recaps written since the last snapshot, oldest first (V-191); the first snapshot after
       * `ready` carries every recap the world holds. */
      annals?: RecapView[];
    }
  /** New ledger lines in log order, posted just before the snapshot that follows them. */
  | { type: 'events'; batch: LedgerLine[] }
  | {
      type: 'saved';
      auto: boolean;
      standby?: boolean;
      save: SaveFile;
      clock: ClockView;
      /** For the save's card: the valley's name and how many live there. */
      place: string;
      people: number;
    }
  /** The save failed its check before anything was replaced; `reason` is shown to the player. */
  /** `old`: the save is from another format or other content, not damaged. */
  | { type: 'loadRefused'; reason: string; old: boolean }
  /** The ledger download: the archived days by key, oldest first, then the recent days' NDJSON. */
  | { type: 'exported'; kind: 'ndjson'; name: string; segments: string[]; text: string }
  /** Days the engine sealed since the last run, for the page to archive (P2.0). */
  | { type: 'segments'; items: { key: string; text: string }[] }
  | { type: 'inspected'; tile: TileView | undefined; again?: true }
  /** The item page for an `item` request; none when the item is gone. */
  | { type: 'item'; item: ItemView | undefined }
  /** The animal page for an `animal` request; none when the animal is gone. */
  | { type: 'animalPage'; page: AnimalPage | undefined }
  /** The page for a `reeve` or `raid` request; none once they have gone. */
  | { type: 'reevePage' | 'raidPage'; page: ReevePage | undefined }
  | { type: 'dangerPage'; page: DangerPage; again?: number } // the id a fresh copy was asked of
  | { type: 'trips'; trips: TripsView }
  | import('./protocol-legends.ts').LegendsAnswer
  | { type: 'lifePage'; person: number; life: LifeView | undefined }
  /** The causes of line `id`, nearest first, each with its depth (1 is a direct cause). */
  | { type: 'causes'; id: number; lines: (LedgerLine & { depth: number })[] }
  /** The region of a plain seed and its valleys on offer, before any world begins. */
  | { type: 'picker'; seed: string; region: RegionView; valleys: ValleyPreview[] }
  /** The running world's region and which valley it settled; none for a world from a plain seed. */
  /** The region, with the lord and the villages' regard once there are any (6C Slice 4). */
  | ({ type: 'region'; region?: RegionView; site: number } & RegionDetail)
  /** The engine stopped. `commands` is the running world's whole command log, so the page can
   * add the levers given since its last standby copy to the rescue save. */
  | { type: 'error'; message: string; tick?: number; commands?: Command[] };
