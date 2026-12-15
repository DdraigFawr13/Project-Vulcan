// What the growing town reads from content (town.json, 6D, V-244, V-245).

/** One thing a stage waits on: every household housed, `n` living, a well, a shrine or a tavern,
 * a laid road within `n` tiles of the green, or a right from the lord (6D Slice 6). `met` words
 * the stage line ("{n}" is filled in), `wait` what the stage page says it waits on. */
export interface StageNeedDef {
  kind: 'homes' | 'living' | 'well' | 'shrineOrTavern' | 'road' | 'right';
  n?: number;
  met: string;
  wait: string;
  /** Words the fall's line opens with once the need is lost (6D Slice 7); none for `homes`,
   * which counts only on the way up. */
  lost?: string;
}

export interface TownDef {
  /** Camp first; each needs all of its `needs` (and the stage before it). */
  stages: readonly {
    id: string;
    name: string;
    /** What reaching it meant, for the town page (6D Slice 4). */
    about: string;
    needs: readonly StageNeedDef[];
  }[];
  /** Words the stage line ends with: a feast kept, or none under a Feasts law of no feast days. */
  feast: { kept: string; none: string };
  /** The Town ways law: set to `setting` when stage `from` is reached, unless already set. */
  law: { id: string; from: string; setting: string };
  /** From the street stage a home's door looks for a road within `door` tiles and a neighbour's
   * wall `beside` tiles off (never nearer); each tile further costs `weigh`, up to `most` tiles.
   * Each tile from the green costs `green`, so the free road-side plot nearest it goes first (6D
   * review q2). */
  street: { door: number; beside: number; weigh: number; most: number; green: number };
  /** A lane is at most `most` tiles long; the Build sheet's Lanes row (`name`, `start`, 6D Slice
   * 4) ranks lane work as the Roads row ranks roads. */
  lane: { name: string; start: number; most: number };
  /** At stage `stage` the most walked road is laid `width` tiles wide, the High Street. */
  high: { stage: string; width: number };
  /** The hall (6D Slice 3 part B, V-248; V-268): once `outside` or more stood outside at
   * `running` moots running it adds a room, one a season, at any stage; from stage `stage` the
   * Build sheet's Hall row (`name`, `start`) wants a hall of house size `size` on the green once a
   * room it added is full too, citing the crowd outside. A hall, tavern or schoolroom is sited
   * within each of `edge` tiles of the green in turn before anywhere further (6D review q2). */
  hall: {
    name: string;
    /** The board hung by its door (art) and what the hall holds and when the moot meets, for its
     * page (6D Slice 4; `page` fills "{every}" and "{hour}" from colony `moot`). */
    board: string;
    holds: string;
    page: string;
    start: number;
    size: string;
    stage: string;
    outside: number;
    running: number;
    edge: readonly number[];
  };
  /** Smelly and smoky work (the midden, the tan pits, the kiln) keeps from homes (6D Slice 2): each
   * house within `near` tiles of a site counts as `weigh` tiles further out. */
  quarter: { near: number; weigh: number };
  /** The butcher's yard (6D Slice 2): sited within `near` tiles of the midden; once it stands a kill
   * lies whole as one `item`, dragged there at `drag` per cent of a walker's pace and dressed in
   * `minutes`. */
  butcher: { item: string; near: number; minutes: number; drag: number };
  /** Growing pains (6D Slice 5, V-255): strains felt by colonists and the works they bring. */
  strains: StrainsDef;
  /** Trade before coin (6D Slice 6, V-257): what each dial does is in engine/market/MODULE.md. */
  market: MarketDef;
  /** Far work set up by its ground (6D Slice 2): a yard of a kind (`clay`, `lime`) once its digs
   * lay over `walk` tiles from the kiln in town on `loads` digs in a season; its kiln within `near`
   * tiles of the last dig, else `reach`; what lies within `heap` of it is the yard's; its worker
   * carries out firewood for `firings` firings at a time. `what` words the yard's line. */
  yard: {
    walk: number;
    loads: number;
    near: number;
    reach: number;
    heap: number;
    firings: number;
    kinds: readonly { id: 'clay' | 'lime'; name: string; what: string; item: string }[];
  };
  /** The town's own name (6D Slice 7, V-259). */
  names: TownNamesDef;
  /** Street names (6D Slice 7, V-259). */
  streets: StreetsDef;
  /** Ruins and the fall (6D Slice 7 part B, V-259): a home nobody lives in stands cold, and after
   * `days` with it empty its roof falls in (a ruin, mended by its next household's thatch, `mend`
   * words the taking, `movedOut` a cold home emptied by a move); those whose home is within `near` of a ruin keep memory `beside`. A stage
   * falls back after `fall` days with one of its needs unmet, everyone living keeping `fell`. The
   * hall goes quiet after `quiet` days with no moot of `least` or more. */
  ruin: {
    days: number;
    near: number;
    fall: number;
    quiet: number;
    least: number;
    fell: string;
    beside: string;
    mend: string;
    /** Words: a cold home's line when nobody died or left; the fall's line's verbs and stand-in. */
    movedOut: string;
    died: string;
    left: string;
    someone: string;
  };
}

/** The first moot held once the town reaches stage `stage` hears up to three names from its story:
 * the most-held tale that has a name here (`has`: a word its line held), the founder with the most
 * living kin (their name and one of `ends`), and the oldest wedding standing (one of `names`); each `why`
 * says what the name is after. Who came speaks for the name that pulls them most (`pull`: a tale
 * seen or heard, the founder or one of the couple themselves, their kin, the couple's friends). */
export interface TownNamesDef {
  stage: string;
  tales: readonly { tale: string; has?: string; name: string; why: string }[];
  founder: { ends: readonly string[]; why: string };
  wedding: { names: readonly string[]; why: string };
  /** From the valley itself (V-268, 6D review q7): its range on the map (the range's own word and
   * one of `ends`), pulling everyone a little; the trade `least` or more of the living live by
   * (one of its `names`), pulling them as kin. A neighbour's name is never offered, and which of
   * a list is offered goes by the valley. */
  land: {
    range: { ends: readonly string[]; why: string };
    trade: { least: number; names: Readonly<Record<string, readonly string[]>>; why: string };
  };
  pull: { saw: number; heard: number; self: number; kin: number; friend: number };
}

/** A road of `least` tiles or more (a lane or the High Street at any length) is named once a home
 * stands within `near` tiles of it: the High Street `high`; else after the first of `by` (a
 * furniture kind) within `near` of it; else after the first household on it (`household`, its
 * line saying `home`). A name is never given twice. */
export interface StreetsDef {
  least: number;
  near: number;
  high: string;
  by: readonly { kind: string; name: string; what: string }[];
  household: string;
  home: string;
  /** A second way that would take a name already given takes this one ("Back {name}"). */
  back: string;
}

/** One strain (6D Slice 5): counted over the last `days` days, over `line` it wants furniture kind
 * `want`, ranked under Build sheet row `row` (shown from Slice 8); `felt` words the want's line
 * ("{n}", "{whose}", "{who}", "{water}" and "{apart}" filled in). */
export interface StrainDef {
  id: 'walk' | 'queue' | 'dark' | 'slops' | 'ford' | 'bridge' | 'thatch' | 'pits' | 'strays';
  name: string;
  days: number;
  line: number;
  want: string;
  row: string;
  felt: string;
  /** The Build sheet's Felt note (Slice 8): `note` what is felt ("{whose}", "{water}"), `count`
   * how much ("{n}"), `mark` the line it wants its work from ("{line}"). */
  note: string;
  count: string;
  mark: string;
}

export interface StrainsDef {
  list: readonly StrainDef[];
  /** Wells after the first: one draws at a time for `draw` minutes; at most `most` wells, a new one
   * sited within `near` of the house that felt the walk, none within `apart` of another. */
  well: { draw: number; most: number; apart: number; near: number };
  /** A walker in the dark off lit ground stumbles 1 in `per` minutes (a bruise to one of `parts`,
   * health.hurt `what` / `where`); a lit lamp post lights `light` tiles round it; stumbles within
   * `near` of one spot gather for a lamp there; at most `most` lamp posts. */
  dark: {
    per: number;
    light: number;
    near: number;
    most: number;
    parts: readonly string[];
    what: string;
    where: string;
  };
  /** A home's slops foul water within `near` tiles of its walls until a cesspit stands behind it. */
  slops: { near: number };
  /** Stepping stones lie on at most `most` tiles of one ford (`what` words them), a bridge
   * (`bridge`) replaces stones still crowded. */
  ford: { most: number; what: string; bridge: string; stone: string };
  /** The drain (once `pits` passes its line): its mouth on running water within `reach` of the
   * green, built within `near` of it; water within `below` steps downstream of it is foul. */
  drain: { below: number; reach: number; near: number };
  /** A flock left out a night strays at dawn `chance` per cent: a beast eats `eats` sown tiles
   * (`penned` once a pound stands, built within `near` of the pasture). */
  strays: { chance: number; eats: number; penned: number; near: number };
  /** What each work's builder's line says it does. */
  works: readonly { id: string; done: string }[];
}

export interface MarketDef {
  /** The aside under the market page's title (Slice 8). */
  page: string;
  /** The lord's market right waits for the town to reach stage `stage`. */
  right: { stage: string };
  /** The Build sheet's Market row (6D Slice 6 part 2). */
  build: { name: string; start: number };
  /** What market days bring, each once the last stands and a market day has been held since:
   * the green paved `r` tiles round, `n` stalls, the cross, then a cart yard of `tiles` once a
   * market day brings `carts` carts; `why` words each want, `strain` names what was felt. */
  works: {
    square: { r: number; why: string };
    stalls: { n: number; why: string };
    cross: { why: string };
    yard: { carts: number; tiles: number; why: string };
    strain: string;
  };
  /** With the right, a market day on day `on` of each month: `carts` carts from up to `reach`
   * days, and `stay` in 100 a traveller who asks to stay. */
  day: { on: number; carts: number; reach: number; stay: number };
  pedlar: {
    come: readonly { month: string; day: number; after: string }[];
    hour: number;
    waits: number;
    reach: number;
    year: number;
    bring: number;
    load: number;
    tool: { item: string; count: number };
    road: string;
    from: string;
    short: string;
    none: string;
    little: string;
  };
  /** 6E Slice 6 part 2: the dark path whose holders sell their stash to a cart (the
   * light-fingered). */
  fence: { paths: readonly string[] };
  /** Each stock good's or ware's worth in a swap. */
  values: Readonly<Record<string, number>>;
  /** Goods with no stock level the cart takes all of from the store (6U Slice 2). */
  loose: readonly string[];
  /** What a cart from each kind of place carries; the last (no kinds) comes from down the road. */
  wares: readonly { kinds: readonly string[]; words: string; items: readonly string[] }[];
}

export interface TownDefs {
  town: TownDef;
}
