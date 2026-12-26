// What the colony system reads from content (colony.json, P6.6, V-158, V-159): standing and its
// causes, the elder, factions and their petitions.

/** A cause of standing: how much it moves it, for how many days, and its words. */
export interface StandingCause {
  by: number;
  days: number;
  text: string;
}

export interface ColonyDef {
  /** The hour of the day the colony is worked out. */
  hour: number;
  standing: {
    start: number;
    /** Each `per` points from the start lean every law answer one point. */
    per: number;
    words: readonly { word: string; at: number }[];
    trusts: string;
    distrusts: string;
    /** A winter with at most `most` hungry days a person. */
    fedWinter: StandingCause & { most: number };
    /** Each `every` days, when `share` per cent of the answers keep the laws. */
    kept: StandingCause & { every: number; share: number };
    /** Each `every` days a harsh setting stands in hard times, its `harsh` (laws.json). */
    harsh: { days: number; every: number; text: string };
    /** Each `every` days (6A review P2), when someone holds the `hungry` memory and the store
     * holds `food` days of food or less, whatever the laws. */
    storeOut: StandingCause & { every: number; food: number; hungry: string };
    answered: StandingCause;
    stood: StandingCause;
    ignored: StandingCause;
    elderDied: StandingCause;
  };
  elder: {
    least: number;
    sway: number;
    friendDays: number;
    founder: number;
    listener: number;
    listeners: number;
    /** Trust lost while the valley knows their dark path (6E). */
    known: number;
    /** Trust lost for each other grown-up (up to three) who holds a lie about them (6E). */
    slandered: number;
    /** Trust lost for `days` after folk of their old home raided the valley (P8 Slice 5). */
    kin: { by: number; days: number };
    keeps: number;
    traits: Readonly<Record<string, number>>;
    roles: Readonly<Record<string, number>>;
    follows: string;
    sides: string;
    /** Each villager's vote (V-173): `least` votes to be elder; `friend`, `shared` (a trait) and
     * `plight` (a role a plight calls for) through the voter's eyes; the sitting elder's
     * `incumbent` boost, lost once standing has fallen `drop` since they took over. */
    vote: {
      least: number;
      friend: number;
      shared: number;
      plight: number;
      plights: Readonly<Record<string, string>>;
      afraid: readonly string[];
      incumbent: number;
      drop: number;
      looks: string;
      fallen: string;
      /** 6E Slice 4 part B: lean towards a candidate whose `gifted` memory a voter holds fresh;
       * the runner-up's memory (`passed`) about the one chosen. */
      gift: number;
      gifted: string;
      passed: string;
    };
  };
  faction: {
    least: number;
    share: number;
    strong: number;
    lean: number;
    stands: string;
    /** Days a new faction holds together whatever its members feel (6A review P5). */
    hold: number;
    /** Days after breaking up within which a faction against the same setting keeps its name. */
    keepName: number;
    /** Days before a faction forms again against the same setting, or a protest is told again (V-391). */
    again: number;
    /** Patterns that make a stock name the valley's own: `{stock}`, `{who}`, `{place}` (V-318). */
    named: readonly string[];
  };
  petition: { days: number };
  /** The weekly moot and the elder's chair (6D Slice 3, V-248). */
  moot: {
    every: number;
    on: number;
    hour: number;
    hours: number;
    wait: number;
    share: number;
    keep: number;
    badBlood: readonly string[];
    speakers: number;
    lean: number;
    /** The words for a lean from the moot's talk, for and against. */
    swayed: string;
    stirred: string;
    /** Over `idle` per cent of a week's work hours idle, the first waiting kind of `works` (Build
     * sheet kinds) goes first for a season (6D Slice 3 part B). */
    slack: { idle: number; works: readonly string[] };
    chair: { after: number; hours: number; heard: number };
    away: Readonly<Record<string, string>>;
  };
  mood: { causes: number };
  /** Troubles (6U Slice 6, V-285 q1 to q3): a strain felt at the faction bar `days` running. */
  troubles: {
    days: number;
    /** The trouble line's last words: the law it will ask for, or none. */
    ask: string;
    none: string;
    /** The bar for a trouble the valley's leans make its own (V-318 q3). */
    land: { least: number; share: number; days: number };
    kinds: readonly TroubleDef[];
  };
  /** Turning points (6U Slice 6, V-285 q4 to q6). */
  turning: TurningDefs;
}

/** A trouble: its words, the memories that make someone feel it, the law steps it asks for in
 * turn (`to`: the setting its memories favour, asked one step at a time), the names a faction
 * from it takes; `turning`: it forms a faction only through a turning point (the lord's year). */
export interface TroubleDef {
  id: string;
  name: string;
  memories: readonly string[];
  asks: readonly { law: string; to: string }[];
  names: readonly string[];
  turning?: boolean;
  /** The leans that make it the valley's own, heard at the `land` bar (V-318 q3). */
  leans?: readonly string[];
}

/** What a turning point does (V-318): each is one engine mark (`turning/marks.ts`). */
export type TurningMark = 'feud' | 'lean' | 'elder' | 'family' | 'hard' | 'lord' | 'path';

/** One kind of turning point: its weight in the draw and its words; its mark, the lines kept as
 * its cause (`from`, and `blows` when set; `colony.trouble` lines only of `troubles`) and those
 * that ask for it at once (`now`). */
export interface TurningKind {
  id: string;
  weight: number;
  what: string;
  /** Heads its season's recap, and what it left (6U Slice 8): the line's slots and `{season}`. */
  title: string;
  left: string;
  mark: TurningMark;
  from?: readonly string[];
  blows?: boolean;
  now?: readonly string[];
  troubles?: readonly string[];
}

export interface TurningDefs {
  /** The hour of each day turning points are looked at. */
  hour: number;
  /** At most `most` a year (the day by the storyteller's odds, V-380 q5); causes from the last
   * `recall` days. */
  most: number;
  recall: number;
  /** What has to happen first (V-331): `lines` ledger lines of at least `importance` (lines a
   * recap would tell) since the last turning point, or since the start, before one is drawn. */
  heap: { lines: number; importance: number };
  /** Lines of fists thrown: the feud's causes and the dark paths' brawls. */
  blows: readonly string[];
  kinds: readonly TurningKind[];
  /** The feud's memory, given each grown-up of one household about the other's head. */
  feud: string;
  /** The hard season's lasting memory. */
  hard: string;
  /** Days a newcomer family's kin take to follow; days the lord's faction holds. */
  kin: number;
  lordHold: number;
}

export interface ColonyDefs {
  colony: ColonyDef;
}
