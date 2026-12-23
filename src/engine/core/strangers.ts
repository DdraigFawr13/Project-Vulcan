// What homes and strangers read from content (strangers.json, Phase 5 Bundle 4, P5.9, P5.14).
// Rates are percents, days game days.

/** A reason a neighbour sends someone, read from its record. */
export interface StrangerKindDef {
  id: string;
  name: string;
  /** "has gone hungry", after the place's name. */
  words: string;
  /** Someone fleeing it is in need, which the Strangers law's middle setting lets in. */
  need: boolean;
}

/** What a law's settings say abroad (Phase 8P Slice 4): percents on how many come (`all`) and on
 * some reasons (`who`), a reason they open, and the words for whom they draw or put off. */
export interface NoticeLawDef {
  law: string;
  settings: readonly string[];
  all?: number;
  who?: Readonly<Record<string, number>>;
  opens?: string;
  draws?: string;
  keeps?: string;
}

/** Who hears of the valley, day by day (schemas-strangers.ts says each number). */
export interface NoticeDef {
  record: number;
  wander: number;
  alone: number;
  opened: number;
  near: number;
  cold: number;
  word: number;
  gap: number;
  rest: number;
  laws: readonly NoticeLawDef[];
}

export interface StrangersDef {
  notice: NoticeDef;
  /** The `kinds` reason of a traveller from a market day (6D Slice 6). */
  market: string;
  /** The `kinds` reason of kin following a newcomer family (6U Slice 6). */
  kin: string;
  /** Strangers already on a path (6E Slice 6 part 2, V-333): at most one a year, a stranger whose
   * reason is a kind's `from` comes on its dark `path` at `odds` in 100 (read from the line that drew
   * them, no draw), or always when the town path holding `seek`s that kind; `words` say why
   * (`{home}`), and the path opens once they stay. */
  onPath: {
    odds: number;
    kinds: readonly { id: string; path: string; from: string; words: string }[];
  };
  home: { after: number; toward: number; work: Readonly<Record<string, string>> };
  draw: {
    base: number;
    food: readonly { days: number; rate: number }[];
    noBed: number;
    name: number;
    winter: number;
    eat: number;
    hour: number;
    /** The first stranger (V-331): with `hall`, none comes before the valley has a hall (word
     * goes out that a hamlet stands); then the month's draw by the same odds as any other. */
    first: { hall: boolean };
    /** Percent a song made here and a living byname holder add, to at most `most` (V-214); a
     * charter adds `charter` more, named in a newcomer's line by `words` (V-242). */
    fame: { song: number; byname: number; most: number; charter: number; words: string };
  };
  /** With no neighbours on record: the road's place `days` away (lowest, highest), its site
   * kind, and the words naming the songs in a newcomer's line (V-214). */
  way: { days: readonly number[]; kind: string; words: string };
  couple: number;
  animal: number;
  animals: readonly string[];
  /** What a household brings from home, by trade (V-162). */
  goods: {
    trades: Readonly<Record<string, { item: string; count: number }>>;
    need: number;
  };
  years: number;
  wait: number;
  reasons: Readonly<Record<string, string>>;
  kinds: readonly StrangerKindDef[];
  weigh: {
    start: number;
    same: number;
    other: number;
    kin: number;
    kinFirst: number;
    sick: number;
    devout: number;
    lasts: number;
    short: number;
    greedy: number;
    harvest: string;
    skill: number;
    traits: Readonly<Record<string, number>>;
    memories: Readonly<Record<string, number>>;
    /** From the household of a Gifted the stranger taught (V-369). */
    taught: number;
  };
  /** The skill a home is known for (see schemas-strangers.ts). */
  known: {
    kinds: Readonly<Record<string, string>>;
    prefs: Readonly<Record<string, string>>;
    level: readonly number[];
    reach: number;
    nouns: Readonly<Record<string, string>>;
    why: Readonly<Record<string, string>>;
  };
  dissent: number;
  road: { count: number };
  law: string;
  memories: { turned: string; refused: string; feast: string };
  /** The pages' words, read by the worker. */
  words: Readonly<Record<string, string>>;
}

export interface StrangersDefs {
  strangers: StrangersDef;
}
