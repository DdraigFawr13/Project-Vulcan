// What town paths read from content (townpaths.json, 6E Slice 6, V-321). What each dial does:
// docs/TOWN_PATHS.md and src/engine/townpath/MODULE.md.
import type { WorldState } from './types.ts';

/** Which test a town path keeps (each its own, V-321 q1). */
export type TownTest =
  'hard' | 'lawless' | 'tight' | 'feud' | 'emptying' | 'cult' | 'pilgrim' | 'witch' | 'free';

/** Who stands behind a town path, for its line's share: those who keep its law, those who feel
 * its trouble, the grown-ups of the two feuding houses, those gone from the peak, those who hold
 * the cult's creed, or the grown-ups among the test's lines' actors (who saw, who agreed). */
export type TownBehind = 'law' | 'trouble' | 'houses' | 'gone' | 'cult' | 'actors';

export interface TownPathDef {
  id: string;
  test: TownTest;
  /** "the hard town": the epithet after the town's name. */
  epithet: string;
  /** "Hard town": its two words under the clock (6E Slice 8, V-329 q1). */
  word: string;
  /** Why it began, with the test's slots filled (`{setting}`, `{faction}`, `{n}`, `{trouble}`,
   * `{a}`, `{b}`, `{gone}`, `{stayed}`, `{now}`, `{peak}`, `{while}`). */
  why: string;
  /** What it leans (V-321 q5: never a law set or locked), said in its line. */
  lean: string;
  /** Why it ended, by the end's kind. */
  ends: Readonly<Record<string, string>>;
  /** What would end it, in words for the town page (6E Slice 8). */
  endsIf: string;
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
  /** Part 2, the world's answer: the lord's favour cause (lord.json) at each visit while it holds;
   * the pedlar's cart keeps away one visit in `shun`; strangers on a path of these kinds
   * (strangers.json `onPath`) seek it out (`seeks`); `draw` more per cent a month that a stranger comes. */
  favour?: string;
  /** Why it began, by the way its test was met (the free valley: `law` or `camp`). */
  whys?: Readonly<Record<string, string>>;
  shun?: number;
  seeks?: readonly string[];
  draw?: number;
}

export interface TownPathsDef {
  /** Days a sign (a taking, a brawl, a stranger come or gone) is kept for the tests. */
  keep: number;
  /** Lines that are a taking, and lines whose actors leave the valley. */
  takes: readonly string[];
  gone: readonly string[];
  /** Lines whose actors died: the emptying town counts them as gone (V-370 q2). */
  dead: readonly string[];
  /** The share words by `behind`: `{n}` of `{of}`. */
  shares: Readonly<Record<string, string>>;
  /** The town page's words for the town's way (6E Slice 8, V-329). */
  page: Readonly<
    Record<'head' | 'since' | 'child' | 'endsIf' | 'before' | 'was' | 'none' | 'now', string>
  >;
  paths: readonly TownPathDef[];
}

export interface TownPathsDefs {
  townpaths: TownPathsDef;
}

/** The town path that holds now in `world`, read from the town path system's state as data (for
 * the systems it leans: colony, band, lord, market), with the line that began it. */
export function heldTownPath(
  world: WorldState,
  content: { townpaths: TownPathsDef },
): { def: TownPathDef; line: number; since: number } | undefined {
  const st = world.systems['townpath'];
  const def = content.townpaths.paths[(st?.['path'] ?? 0) - 1];
  return def && { def, line: st!['line'] ?? 0, since: st!['since'] ?? 0 };
}
