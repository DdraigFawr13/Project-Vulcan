// What the lean module reads from content (leans.json, 6U Slices 3 and 4, V-276, V-279).

export interface LeanKindDef {
  id: string;
  /** "fishing", for lines. */
  name: string;
  /** The "known for" word: "fish"; `{what}` the ore lean's metal. */
  word: string;
  /** The land that opens it: lake tiles, a flock, trees or rock tiles within `reach` of the green,
   * at least `least`; `words` names it ({n}, {reach}). */
  opens: {
    land: 'lake' | 'flock' | 'trees' | 'rock' | 'ore' | 'salt' | 'game' | 'spring';
    reach: number;
    least: number;
    words: string;
  };
  /** The year's tally (`made:<item>` or `sold:<item>`; `tale:spring` the share of the living who
   * hold the spring's tale) that passes `bar`, counted from year `from`; `least` living at least;
   * `words` ({n}). */
  known: { count: string; bar: number; words: string; from?: number; least?: number };
  /** The small work place: a furniture kind sited `near` its `by` ground; once built, its `jobs`
   * go `quick` per cent quicker. */
  work: {
    kind: string;
    by: 'water' | 'pasture' | 'trees' | 'rock' | 'shaft' | 'green' | 'spring';
    near: number;
    quick: number;
    jobs: readonly string[];
  };
  /** The tradesman known brings: a strangers `kinds` id and the skill they come with. */
  trade?: { kind: string; skill: string };
  /** The lord's ask a year once known (`{what}` the ore lean's metal). */
  ask?: { what: string; good: string; count: number };
  /** The goods a buyer cart takes. */
  buys: readonly string[];
  fails: 'fished' | 'flock' | 'felled' | 'never' | 'seams' | 'seam' | 'hunted' | 'unvisited';
  /** Felled: failing under this per cent of the trees it opened with. */
  third?: number;
  /** A buyer leaves this many of a `buys` good with no stock level. */
  keep?: number;
  /** Ore or salt the miners keep digging for beyond what is wanted while the lean holds. */
  dig?: number;
  /** The name it offers the naming moot once known (`{What}` the metal), and the trade (a skill)
   * of those who speak for it. */
  town: { names: readonly string[]; by: string };
}

export interface LeansDef {
  keep: number;
  lake: { per: number; spring: number; out: number; years: number; prefer: number };
  season: number;
  goneAfter: number;
  strain: string;
  under: number;
  once: number;
  game: readonly string[];
  visit: { near: number; walk: number };
  pilgrim: {
    offering: { item: string; count: number; words: string };
    from: string;
    road: string;
    sleep: { tavern: string; hall: string; none: string };
    at: { ring: string; none: string };
  };
  buyer: { come: readonly { month: string; day: number }[]; from: string; road: string };
  kinds: readonly LeanKindDef[];
  rock: readonly string[];
  failWords: Record<
    'fished' | 'flock' | 'felled' | 'seams' | 'seam' | 'hunted' | 'unvisited' | 'under',
    string
  >;
  turn: string;
  townWhy: string;
}

export interface LeansDefs {
  leans: LeansDef;
}
