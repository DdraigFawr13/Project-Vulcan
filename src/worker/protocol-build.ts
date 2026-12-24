// The wire shapes of plans, houses, rooms and the Build sheet (P3.1, P3.7, P3.3, P3.8), split from protocol.ts.
import type { DefenceRow } from './protocol-defence.ts';
import type { LedgerLine } from './protocol.ts';
import type { PastureRow } from './protocol-flock.ts';
import type { GreatWorkRow, WorkMark } from './protocol-work.ts';

/** A tile's house (P3.7): its name, why the colony chose the site, and whether it can be sent back. */
export interface HouseView {
  id: number;
  /** "cottage", or "cottage's second room". */
  name: string;
  /** `plan` or `built`. */
  state: string;
  /** The reason for the site, from the engine. */
  why: string;
  /** The plan can still be sent back: planned, never sent back before, nothing built on it. */
  back: boolean;
  /** The roof in words (6B, P6.11): none yet, or thatch, its age and whether it is worn. */
  roof: string;
  /** The line that sited it; its "why?" leads to the need. */
  sited?: LedgerLine;
  /** A sickroom (P5.6): its page's title, "Sickroom". */
  sick?: string;
  /** A home's or the hall's rows (P5.14): household, beds, feasts, mourning. */
  rows?: { name: string; text: string; why?: number }[];
  /** The home's or the hall's lines, newest first: built, moved in, became the hall, feasts. */
  lines?: LedgerLine[];
}

/** A room as the engine works it out (P3.3), each value in words. */
export interface RoomView {
  name: string;
  tiles: number;
  role: string;
  beauty: string;
  impressiveness: string;
  beds: string;
  /** "Warm, 14 °C · no hearth" (P3.6): the felt temperature at the tile and the room's hearth. */
  warmth: string;
  /** "Candlelit · 2 h of candle left", "Hearthlight", "Daylight" or "Dark after dusk" (P5.13). */
  light: string;
}

/** A house or a room added to one, for the Build sheet and the map (P3.7, P3.8). */
export interface BuildRow {
  id: number;
  /** The tavern or the schoolroom (6B): shown in its own row, not among the homes. */
  inn?: true;
  /** "cottage", or "cottage's second room". */
  name: string;
  /** The size's name: "cottage", or "room" for an added room. */
  size: string;
  /** `plan` or `built`. */
  state: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The house a room was added to; 0 for a house. */
  of: number;
  beds: number;
  /** Where it lies from the green: "west", "north-east". */
  dir: string;
  back: boolean;
  /** It replaced a plan sent back, so it cannot be sent back itself. */
  sent: boolean;
  why: string;
  /** Material brought and needed, per good. */
  mats: { good: string; have: number; cost: number }[];
}

/** A field on the Build sheet (P4.7): what the colony laid out, never a tile to pick (V-049). */
export interface FieldRow {
  id: number;
  /** "Barley field", or "Field" while no crop is chosen. */
  name: string;
  tiles: number;
  /** `plan`, `sown`, `ripe` or `fallow`, and the same in words ("planned", "sown", "ripe"). */
  state: string;
  words: string;
  /** Where it lies from the green: "east", "south-west". */
  dir: string;
  /** It can still be sent back: planned, nothing sown, not itself a replacement. */
  back: boolean;
  /** It replaced a plan sent back. */
  sent: boolean;
  why: string;
}

/** The Smithy row (Bundle 3, V-049): its level, and the plan once the colony has sited it. */
export interface SmithyRow {
  want: { level: number; word: string };
  plan?: {
    id: number;
    /** `plan` or `built`. */
    state: string;
    /** "on the cottage's east side". */
    where: string;
    why: string;
    back: boolean;
    sent: boolean;
  };
}

/** The burial ground on the Build sheet (P5.8, V-041): where it lies from the green, its size, why
 * the colony chose it, and whether it can still be sent back (once, before the first grave). */
export interface BurialRow {
  id: number;
  dir: string;
  w: number;
  h: number;
  why: string;
  back: boolean;
  sent: boolean;
  /** Graves dug so far. */
  graves: number;
}

/** A grave or burial-ground tile page (P5.8): the person and a line about them, the rows and the
 * lines behind them, each with its label. Nothing on it is a lever (V-041). */
export interface PlaceView {
  /** "Grave" or "Burial ground". */
  name: string;
  /** The aside under the title. */
  sub: string;
  /** "Gwallog of Dalig", and one line about them. */
  who?: string;
  about?: string;
  life?: { id: number; words: string }; // who lies here, if their life is still told
  rows: [string, string][];
  lines: { label: string; line: LedgerLine }[];
}

/** A tile's field (P4.7): each value in words from the engine's answers, for the tile page. */
export interface FieldView {
  id: number;
  name: string;
  /** "barley, ripe". */
  crop: string;
  /** "36 tiles, 18 tiles east of the green". */
  size: string;
  /** Sowing, growing or reaping progress, and what it will yield. */
  harvest: string;
  /** The seed kept back or still to be. */
  seed: string;
  /** What a frost does to it. */
  frost: string;
  /** 5B Bundle 2: its soil, the crops its rotation sows next, its blight and how near water it lies. */
  soil: string;
  next: string;
  blight: string;
  water: string;
  /** Who is sowing or reaping it now. */
  here?: string;
  /** The reason it lies there. */
  why: string;
  /** Lines behind it: its latest, the taking up of its work and the one that laid it out. */
  last?: LedgerLine;
  took?: LedgerLine;
  sited?: LedgerLine;
}

/** The Roads row of the Build sheet (P5.10): its level, the next stretch the colony has found
 * while the store lacks its stone, the stone a stretch takes, and each stretch planned or laid. */
export interface RoadsRow {
  want: { level: number; word: string };
  /** "the green to the pasture, walked about 6 times a day". */
  worn?: string;
  /** "A stretch of up to 10 tiles takes 20 stone; 26 in store." */
  stone: string;
  roads: {
    id: number;
    from: string;
    to: string;
    tiles: number;
    /** `plan` while being laid, `built` once laid. */
    state: string;
    /** Tiles laid so far. */
    done: number;
    /** "the most worn stretch of the way from the green to the field, walked about 8 times a day". */
    why: string;
    /** 6D: `lane` or `high` (the High Street), with the line that planned it. */
    kind?: string;
    line?: number;
  }[];
}

/** A strain felt (6D Slice 8), under the Build sheet row that builds its answer. */
export interface FeltNote {
  /** The row's kind: `house`, `hall`, `road` or `pasture`. */
  row: string;
  /** "The walk to water from Eirvald's home". */
  what: string;
  /** "58 minutes a day each". */
  count: string;
  /** "Another well is wanted from 30". */
  mark: string;
  /** How far along the bar, 0 to 100; the mark is at 50. */
  fill: number;
  /** The lines behind it (who fell, who took the flux), for its why?. */
  cites: number[];
}

/** A strain's work, or the market's, planned or built (6D Slice 8), under its row. */
export interface WorkNote {
  row: string;
  /** "Well", "Row of stepping stones". */
  name: string;
  /** "by Eirvald's home: planned, not begun." */
  words: string;
  /** The line that wanted it. */
  line: number;
}

/** The moot's pick for the season (6D Slice 3), under its row while it holds. */
export interface SlackNote {
  row: string;
  words: string;
  line: number;
}

/** The Market row (6D Slice 6's lever, shown from Slice 8 once a market is granted). */
export interface MarketRow {
  want: { level: number; word: string };
  name: string;
  need: string;
}

/** The Build sheet (P3.7): the Houses level, the need, the green and every house and room; since
 * P4.7 also the Fields level, its need in tiles and every field. */
/** A dark path's mark on the map (6E Slice 5 part 2): camp smoke, night lights at a cult's stone,
 * or a sack where food is hidden or hoarded; dashed while secret; `why` is its line's id. */
/** A ward's carver's gilt school mark over its door (P7 S9 part 3, V-364 q5). */
export interface WardMark {
  x: number;
  y: number;
  school: string;
}

export interface DarkMark {
  kind: 'camp' | 'lights' | 'stash' | 'grave' | 'fey' | 'offering' | 'raised';
  x: number;
  y: number;
  known: boolean;
  text: string;
  why: number;
}

/** A mark on the land (6E Slice 8, V-329): its `items` frame and tile, drawn for everyone. */
export interface LandMark {
  frame: string;
  x: number;
  y: number;
}

export interface BuildView {
  /** The great work's row, first on the sheet (6U Slice 8), and every sited work for the map. */
  work?: GreatWorkRow;
  workMarks: WorkMark[];
  /** The Fields level (1 first to 4 last) and its word. */
  fieldWant: { level: number; word: string };
  /** "food for five through winter, about 60 tiles of crops. 36 laid out, 12 planned". */
  fieldNeed: string;
  /** No good soil outside the town ring fits a field. */
  noField: boolean;
  fields: FieldRow[];
  /** Present once the first ingot lies in the store, or a smithy is planned. */
  smithy?: SmithyRow;
  /** The burial ground, once the colony has laid one out (P5.8). */
  burial?: BurialRow;
  /** Present while wild sheep or goats live in the valley, or a pasture is planned or built. */
  pasture?: PastureRow;
  /** The Roads row (P5.10). */
  roads: RoadsRow;
  /** The Tavern row (6B Bundle 5): its level, why it waits, its plan once sited. */
  tavern: PastureRow;
  /** The Schoolroom row (6B Bundle 6): the same shape. */
  school: PastureRow;
  /** The Hall row (6D Slice 4), from the stage that opens it; the same shape. */
  hall?: PastureRow;
  /** The Lanes row (6D Slice 4), from the first lane planned; its lanes are in `roads`. */
  lanes?: RoadsRow;
  /** The Market row (6D Slice 8), once the lord grants a market. */
  market?: MarketRow;
  /** Strains, their works and the moot's pick, each under its row (6D Slice 8). */
  felt: FeltNote[];
  works: WorkNote[];
  slack: SlackNote[];
  /** The named streets for the map: each name at the middle tile of its way (6D Slice 8). */
  streets: { name: string; x: number; y: number; across: boolean }[];
  /** Where carts wait on the green, for the map (6D Slice 8). */
  carts: { x: number; y: number }[];
  /** The dark paths' marks, for the player alone (6E Slice 5 part 2). */
  dark: DarkMark[];
  /** Gilt school marks over warded doors, seen by all (P7 S9). */
  wards: WardMark[];
  /** The marks on the land (6E Slice 8): the gibbet, stocks, cairns, carved stones, camp, cells. */
  land: LandMark[];
  /** The Defences row (P8 Slice 3 part 2). */
  defence: DefenceRow;
  green: { x: number; y: number };
  want: { level: number; word: string };
  /** "5 people sleep under the open sky", or "everyone has a bed". */
  need: string;
  /** No ground near the green fits a house. */
  noGround: boolean;
  houses: BuildRow[];
  /** Homes of their own (P5.14): who still wants one and who has theirs, who comes next, and how
   * the want works; none until anyone wants a home. */
  homes?: { need: string; next: string; note: string };
}

/** A tile of a part (P3.1, P3.2): what it is, how far it has got, who is on it and why. */
export interface PlanView {
  /** The part's content id and name, e.g. `wall-stone`, "stone wall". */
  part: string;
  name: string;
  /** `plan` (to build), `built`, or `down` (to come down). */
  state: string;
  /** Material brought, of the part's cost, and the material's name. */
  have: number;
  cost: number;
  good: string;
  /** The person building it or taking it down, and what they are doing now. */
  builder?: string;
  doing?: string;
  /** The plan's line (placed, or ordered down), and the line it was built under. */
  placed?: LedgerLine;
  built?: LedgerLine;
  /** The alert saying it waits: for material, or because the wall would shut someone in. */
  waiting?: LedgerLine;
}

/** A piece of furniture on a tile (P3.4, P3.5), each value in words from the engine's answers. */
export interface PieceView {
  /** The kind's content id and name, e.g. `bed`, "bed". */
  kind: string;
  name: string;
  /** `plan` while it is being made, `built` once it stands. */
  state: string;
  /** "plain, made by Brennwen": the quality word and the maker (built only). */
  quality?: string;
  /** A bed's owner: "Pedr's bed", or "nobody yet". */
  owner?: string;
  /** What it adds to its room's beauty: "0 to the room". */
  beauty?: string;
  /** A bed's rest against a bedroll. */
  rest?: string;
  /** A bed's privacy: "Pedr sleeps alone here", "3 sleep here". */
  privacy?: string;
  /** Planned: material brought, "2 of 4 logs here", its name ("logs", "stone"), and who is making
   * it and what they are doing. */
  wood?: string;
  good?: string;
  maker?: string;
  /** The bench (built): what it is making, who is at it and what comes next, and why. */
  bench?: { making: string; maker: string; next: string };
  /** A built hearth's fire (P3.6): where it is, whether it is lit, banked or out, its fuel left,
   * what it warms, and the line of its last change with a word for it. */
  fire?: {
    where: string;
    state: string;
    fuel: string;
    reach: string;
    /** The colony's cooked meals (P5.3): "10 of 10 for tomorrow: 4 good stew, ...". */
    meals?: string;
    last?: LedgerLine;
    lastLabel?: string;
  };
  /** A shrine (6B): its faith and how many hold it, its keeper, who prayed this week, and the
   * line that named the keeper. */
  shrine?: { faith: string; keeper: string; prayed: string; named?: LedgerLine };
  /** A well whose water a Gifted found (P7 Slice 7): "found by Thura; it never runs dry". */
  water?: string;
  /** The lines behind it: placed, made, and a bed's claiming. */
  placed?: LedgerLine;
  made?: LedgerLine;
  claimed?: LedgerLine;
}

/** A shaft plan on a tile (Bundle 2): each value in words from the engine's answers, for the tile page. */
export interface ShaftView {
  id: number;
  /** `planned` or `sinking`. */
  state: string;
  /** An adit at a face (V-307), not a shaft. */
  adit?: boolean;
  /** "a shaft with a ladder, down to level 3". */
  what: string;
  /** The reason it lies there, kept with the plan. */
  why: string;
  /** "about 4 hours a level, 12 in all, by whoever takes up Mining; 2 logs for the ladder". */
  work: string;
  /** Who is sinking it now. */
  here?: string;
  /** It can still be sent back: planned, not started, nobody sinking it, not itself a replacement. */
  back: boolean;
  /** The line that planned it; its "why?" leads to the plate. */
  placed?: LedgerLine;
}
