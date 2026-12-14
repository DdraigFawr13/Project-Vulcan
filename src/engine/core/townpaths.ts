// What town paths read from content (townpaths.json, 6E Slice 6, V-321). What each dial does:
// docs/TOWN_PATHS.md and src/engine/townpath/MODULE.md.

/** Which test a town path keeps (each its own, V-321 q1). */
export type TownTest = 'hard' | 'lawless' | 'tight' | 'feud' | 'emptying';

/** Who stands behind a town path, for its line's share: those who keep its law, those who feel
 * its trouble, the grown-ups of the two feuding houses, or those gone from the peak. */
export type TownBehind = 'law' | 'trouble' | 'houses' | 'gone';

export interface TownPathDef {
  id: string;
  test: TownTest;
  /** "the hard town": the epithet after the town's name. */
  epithet: string;
  /** Why it began, with the test's slots filled (`{setting}`, `{faction}`, `{n}`, `{trouble}`,
   * `{a}`, `{b}`, `{gone}`, `{stayed}`, `{now}`, `{peak}`, `{while}`). */
  why: string;
  /** What it leans (V-321 q5: never a law set or locked), said in its line. */
  lean: string;
  /** Why it ended, by the end's kind. */
  ends: Readonly<Record<string, string>>;
  behind: TownBehind;
  /** The law the test reads, the setting it holds at or past (`from`) or stands at (`at`), the
   * setting a trouble asks (`to`). */
  law?: string;
  from?: string;
  at?: string;
  to?: string;
  /** The count the test needs (takings a season, strangers a year, brawls a year, a peak). */
  n?: number;
  /** Per cent: the fall from the peak (emptying), or those gone that end it (hard). */
  share?: number;
  /** The trouble behind it (colony.json `troubles`), and a dark path that also starts it. */
  trouble?: string;
  path?: string;
  /** No faction forms against `law` while it holds (the hard town: nobody petitions). */
  hush?: boolean;
  /** What stops while it holds: `kin` (band strangers' kin following a family). */
  stops?: readonly string[];
  /** Each season it holds: the grown-ups behind it gain `mark`, each living child `child`. */
  mark?: string;
  child?: string;
}

export interface TownPathsDef {
  /** Days a sign (a taking, a brawl, a stranger come or gone) is kept for the tests. */
  keep: number;
  /** Lines that are a taking, and lines whose actors leave the valley. */
  takes: readonly string[];
  gone: readonly string[];
  /** The share words by `behind`: `{n}` of `{of}`. */
  shares: Readonly<Record<string, string>>;
  paths: readonly TownPathDef[];
}

export interface TownPathsDefs {
  townpaths: TownPathsDef;
}
