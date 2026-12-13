// What the pastime module reads from content (pastimes.json, 6U Slice 2, V-273).

export interface PastimeKindDef {
  id: string;
  /** "fishing", for lines. */
  name: string;
  /** The strip's words: "Visiting {friend}". */
  doing: string;
  /** Done indoors, so in winter and after dark too. */
  indoor: boolean;
  /** Minutes one spell lasts, from and to. */
  spell: readonly number[];
  /** The skill a spell practises, a tagging child's too. */
  skill?: string;
  /** What a season of it left, for the Spare time block (6U Slice 8): `{n}` what it brought in,
   * `none` when it brought in nothing countable, `gave` when some were given away (`{gave}`). */
  left: string;
  none?: string;
  gave?: string;
}

export interface PastimesDef {
  kinds: readonly PastimeKindDef[];
  traits: Readonly<Record<string, readonly string[]>>;
  none: readonly string[];
  /** A heavy memory's kind, put first for life, and the line's words for why. */
  memories: Readonly<Record<string, { kind: string; why: string }>>;
  fallback: readonly string[];
  practice: string;
  practiceWhy: string;
  evening: number;
  slower: number;
  walk: { far: number; near: number };
  reach: number;
  carving: { minutes: number; wood: string; item: string; gift: string; things: readonly string[] };
  mend: { below: number };
  tend: { perHour: number; most: number };
  hand: { jobs: readonly string[]; reach: number };
  visit: { reach: number };
  child: { near: number; tagAge: number; tagReach: number; every: number };
  mishap: { animal: number; sight: number; memory: string; nick: number };
}

export interface PastimesDefs {
  pastimes: PastimesDef;
}
