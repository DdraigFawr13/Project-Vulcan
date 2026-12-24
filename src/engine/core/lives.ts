// Everyone's life in short (Phase 8P Slice 6, V-420): content lives.json, which ledger lines are
// moments of whose life, with their weight and words. See src/content/schemas-lives.ts.

/** Whose moment a line is: its first, second or third actor, `all` of them, the `rest` but the
 * first, or the first's partner, parents or children. */
export type MomentWho =
  'first' | 'second' | 'third' | 'all' | 'rest' | 'partner' | 'parent' | 'child';

export interface MomentDef {
  event: string;
  who: MomentWho;
  weight: number;
  say: string;
  /** The words for the second time and after in one life. */
  again?: string;
  /** Data slots that must start with one of these words. */
  if?: Readonly<Record<string, readonly string[]>>;
  /** Only those whose name is in this data slot. */
  named?: string;
  /** Not told when the same life has one of these within `foldDays`. */
  under?: readonly string[];
  grown?: boolean;
  /** Nobody knew: never kept for a child (V-390). */
  secret?: boolean;
  /** The words for the first actor to this person, by their sex. */
  rel?: { m: string; f: string };
  /** Slots the line's data has beside its template's. */
  data?: readonly string[];
}

export interface DarkLifeDef {
  opened: string;
  /** Each end's words, with no full stop. */
  ends: Readonly<Record<string, string>>;
  /** The ends that say so when the valley never knew. */
  quiet: readonly string[];
}

export interface LivesDef {
  perSeason: number;
  foldDays: number;
  /** Days the life of someone dead or gone is kept, unless the valley tells of them. */
  keepDays: number;
  suggest: number;
  moments: readonly MomentDef[];
  untold: string;
  dark: Readonly<Record<string, DarkLifeDef>>;
  opening: { founder: string; came: string; master: string; born: string; left: string };
  when: string;
  /** Why each comes next: by tie, `killer`, `master`, `pupil`, `grief` and `memory`. */
  next: Readonly<Record<string, string>>;
  /** Memories that are grief, and memories of someone that are no reason of their own. */
  grief: readonly string[];
  passed: readonly string[];
}

export interface LivesDefs {
  lives: LivesDef;
}
