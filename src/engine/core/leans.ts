// What the lean module reads from content (leans.json, 6U Slice 3, V-276).

export interface LeanKindDef {
  id: string;
  /** "fishing", for lines. */
  name: string;
  /** The "known for" word: "fish". */
  word: string;
  /** The land that opens it: lake tiles, a flock, trees or rock tiles within `reach` of the green,
   * at least `least`; `words` names it ({n}, {reach}). */
  opens: { land: 'lake' | 'flock' | 'trees' | 'rock'; reach: number; least: number; words: string };
  /** The year's tally (`made:<item>` or `sold:<item>`) that passes `bar`; `words` ({n}). */
  known: { count: string; bar: number; words: string };
  /** The small work place: a furniture kind sited `near` its `by` ground; once built, its `jobs`
   * go `quick` per cent quicker. */
  work: {
    kind: string;
    by: 'water' | 'pasture' | 'trees' | 'rock';
    near: number;
    quick: number;
    jobs: readonly string[];
  };
  /** The tradesman known brings: a strangers `kinds` id and the skill they come with. */
  trade: { kind: string; skill: string };
  /** The lord's ask a year once known. */
  ask: { what: string; good: string; count: number };
  /** The goods a buyer cart takes. */
  buys: readonly string[];
  fails: 'fished' | 'flock' | 'felled' | 'never';
  /** Felled: failing under this per cent of the trees it opened with. */
  third?: number;
  /** A buyer leaves this many of a `buys` good with no stock level. */
  keep?: number;
}

export interface LeansDef {
  keep: number;
  lake: { per: number; spring: number; out: number; years: number };
  season: number;
  goneAfter: number;
  strain: string;
  buyer: { come: readonly { month: string; day: number }[]; from: string; road: string };
  kinds: readonly LeanKindDef[];
  rock: readonly string[];
  failWords: { fished: string; flock: string; felled: string };
}

export interface LeansDefs {
  leans: LeansDef;
}
