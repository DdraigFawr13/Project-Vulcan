// What the dark paths read from content (callings.json `dark`, 6E): split from `callings.ts`,
// which passed its 400-line limit in the 6E balance pass.

export interface DarkDef {
  /** 6E Slice 5: how a path began, by its opening's `how`, for the person sheet. */
  began: { history: string; luck: string; nudge: string };
  /** The paths the Strange ways law's page lists, by callings.json id. */
  strange: readonly string[];
  /** The player's map marks' words (6E Slice 5 part 2): camp smoke, night lights at a cult's
   * stone, a stash and a hoard, and the secret and known tails. */
  marks: {
    camp: string;
    lights: string;
    stash: string;
    hoard: string;
    secret: string;
    known: string;
  };
  /** Per cent each look that someone missing one test that is not `must` starts anyway. */
  luck: number;
  /** 6E balance: days a path opened by history or luck stays shut to anyone else. */
  apart: number;
  /** Days on a stage before the next (a stage's `hold` overrides). */
  hold: number;
  /** Days with no feed before they step back a stage. */
  starve: number;
  /** Per cent of the other grown-ups holding a tale of a sign before the valley knows. */
  known: number;
  /** Days between signs seen of one path. */
  seen: number;
  /** A light-fingered stash this big at the last stage, `days` held, is quietly rich. */
  rich: { count: number; days: number };
  /** The memory a holder keeps once the valley knows. */
  shamed: string;
  /** The hour of a winter night a drunkard walks home from the tavern (a stage's `snow`). */
  snowHour: number;
  /** The words when a light-fingered holder is caught and let off, a stage back. */
  letOff: string;
  /** The memories of a slanderer caught in a lie, and of the one lied about (dark `hear.ts`). */
  lied: { caught: string; about: string };
  /** The tale level (0 mildest) a grown-up must hold a sign's tale at to believe it. */
  believe: number;
  /** 6E Slice 2, the quack (dark `cure.ts`): a sickness passing within `days` of a cure is their
   * credit, unless a healer's draught came first (`shownUp`, the memory about that healer); at
   * `trusted` credits on the last stage they are trusted for life; `what` the cures' words. */
  cure: { days: number; trusted: number; shownUp: string; what: readonly string[] };
  /** 6E Slice 2, the miser (dark `hoard.ts`): the memory for life about whoever robbed the hoard. */
  robbedBy: string;
  /** 6E Slice 4 (engine cell): a grown-up with one of `traits`, no spouse, `misery` days low or
   * a fresh loss of close kin (`losses`) builds a cell `past` tiles beyond the town ring, `trees`
   * trees within `near`, water within `water`, `apart` from another cell, in `minutes` of free
   * time. */
  cell: {
    traits: readonly string[];
    misery: number;
    losses: readonly string[];
    /** Fresh memories about anyone that drive one apart too (a friend lost, shame, a refusal). */
    wounds: readonly string[];
    past: number;
    trees: number;
    near: number;
    water: number;
    apart: number;
    minutes: number;
    /** The dark path ending that brings a hermit home. */
    home: string;
    /** The Strange ways setting a founding people starts at, by its culture's magic. */
    ways: Readonly<Record<string, string>>;
  };
  /** 6E Slice 4 part B: the prophet's prophecy kinds (`memories` the ones each grows from), its
   * day `days` on; the tales whose holders may follow; a rite every `rite` days; `folk` the cult's
   * name when its faith has no schism name left ("{name}'s folk"); `recall` days back, a kind whose
   * lines the valley saw may be foretold again. */
  prophecy: {
    days: number;
    recall: number;
    kinds: readonly {
      id: string;
      word: string;
      /** The prophecy failed: "no wolves came down on the valley". */
      none: string;
      events: readonly string[];
      memories?: readonly string[];
    }[];
    tales: readonly string[];
    rite: number;
    folk: string;
    /** Traits that draw a holder of the tale to follow. */
    drawn: readonly string[];
  };
  /** A strange misfortune: a line of `event` (with a cause of type `after`), in words. */
  misfortune: readonly { event: string; word: string; after?: string }[];
  /** An accusation at the moot: `share` per cent agreeing; under Watch a second within `watch`
   * days casts out; the `shunned` memory under Welcome; `act` in the casting out's words; the
   * `roles` that make someone the zealot's mark (besides a hermit). */
  accuse: {
    share: number;
    watch: number;
    shunned: string;
    /** Held for life by the grown kin of one an agreed accusation names (6E balance). */
    kin: string;
    act: string;
    roles: readonly string[];
    /** A zealot ready to accuse with nobody to blame: the path's dry reason. */
    nobody: string;
    outcomes: Record<'shun' | 'watch' | 'drive' | 'again' | 'none', string>;
  };
  /** The memory a schemer's gift leaves, about them. */
  gift: string;
  /** The witch-hunter's tests, in order, one a season (`season` days): each a line's words and the
   * memory it leaves the tested; `days` the hunt's window for a spell or sign seen. */
  hunt: {
    season: number;
    days: number;
    tests: readonly { id: string; word: string; memory: string }[];
  };
  /** The false Gifted's tricks: `fail` per cent a trick fails before the one who paid (exposed,
   * charged as a cheat); `wise` tricks on the last stage, taken for a wise one for life; the words
   * of a claimed gift (`claims`, for those who think magic no harm) and of a charm against witches
   * (`charms`, for those who fear it); `failed` the reason a failed trick gives. */
  trick: {
    /** The path's id (V-373). */
    path: string;
    fail: number;
    wise: number;
    claims: readonly string[];
    charms: readonly string[];
    failed: string;
  };
  /** P7 Slice 7 part 3, the weather-caller (rite `call.ts`): a call needs a drought `after` days
   * past its start; at power `strong` a rain or the warm wind (`warm` degrees); under it a shower
   * easing a drought `ease` days or a `breath`; `minutes` at the circle; a flood within `blame` days
   * of a call is laid at the caller's door; memories `thanks` (a called rain ended a drought),
   * `bank` (a bank laid after a blame), `strained` (a weak call). */
  sky: {
    after: number;
    thanks: string;
    bank: string;
    strained: string;
    strong: number;
    ease: number;
    warm: number;
    breath: number;
    minutes: number;
    blame: number;
    words: Readonly<Record<SkyWord, string>>;
  };
  /** Part 4, the hungry stone (rite `stone.ts`): offerings of the `pay` kind the store holds most;
   * a blessed row yields `row` per cent; the life asked: one the keeper holds a `grudges` memory
   * about, else an outsider. */
  stone: {
    /** The path's id (V-373). */
    path: string;
    hour: number;
    pay: readonly string[];
    row: number;
    grudges: readonly string[];
    words: Readonly<Record<StoneWord, string>>;
  };
  /** P7 Slice 8, the necromancer (rite `dead.ts`): acts at `hour`; opens on a `close` memory of one
   * buried; raises a grave under `grave` days old or a beast dead within `beast` (lines of
   * `beasts`), which guards home `guard` days; a worker labours `labour.hours` at their trade (else
   * `labour.kind`); seen within `near` tiles leaves `dread`; speaking eases grief `ease` days and
   * leaves `spoke`; the raised one's kin hold `kin`; cast out for `act`; `book` the item. */
  dead: {
    /** The path's id, and the schools whose robbed graves hold a book of the dead. */
    path: string;
    schools: readonly string[];
    hour: number;
    close: readonly string[];
    grave: number;
    beast: number;
    guard: number;
    near: number;
    ease: number;
    labour: { hours: number; kind: string };
    spoke: string;
    dread: string;
    kin: string;
    act: string;
    book: string;
    beasts: readonly string[];
    words: Readonly<Record<DeadWord, string>>;
  };
  /** Part 2, the fey-touched (rite `fey.ts`; dials in docs/THE_DEAD_AND_FEY.md "Part 2 as built"). */
  fey: FeyDials;
}

/** The fey-touched's dials (callings.json `dark.fey`). */
export interface FeyDials {
  path: string;
  schools: readonly string[];
  places: Readonly<Record<string, string>>;
  near: number;
  alone: number;
  dusk: number;
  dawn: number;
  season: number;
  hour: number;
  finds: readonly string[];
  count: number;
  luck: number;
  rot: readonly string[];
  pay: readonly string[];
  tier: string;
  away: number;
  never: number;
  strange: string;
  lucky: string;
  back: string;
  grief: string;
  words: Readonly<
    Record<'hours' | 'find' | 'rot' | 'woke' | 'stronger' | 'watched' | 'alone' | 'same', string>
  >;
}

/** P7 Slice 8, the necromancer's words (callings.json `dark.dead.words`). */
export type DeadWord =
  | 'grave'
  | 'cairn'
  | 'robber'
  | 'hidden'
  | 'tale'
  | 'none'
  | 'beast'
  | 'worker'
  | 'guards'
  | 'works'
  | 'seen'
  | 'filled'
  | 'laid';

/** Part 4, the hungry stone's words (callings.json `dark.stone.words`). */
export type StoneWord = 'row' | 'lamb' | 'none' | 'stone' | 'thrown';

/** The weather-caller's words (callings.json `dark.sky.words`). */
export type SkyWord =
  'rain' | 'shower' | 'warm' | 'breath' | 'circle' | 'harder' | 'drought' | 'frost';
