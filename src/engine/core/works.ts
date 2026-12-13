// What the big work module reads from content (works.json, 6U Slice 7, V-288).

/** One kind of big work: the lean it answers (`lean`) or the trouble (`trouble`), what it is
 * sited by, and how a finished one answers its cause (`answer`, its `words` for lines). */
export interface WorkKindDef {
  id: string;
  title: string;
  lean?: string;
  trouble?: string;
  by: 'lean' | 'store' | 'green' | 'burial' | 'bridge';
  answer: {
    kind: 'quick' | 'fish' | 'meat' | 'pilgrim' | 'spoil' | 'fade' | 'bridge' | 'none';
    jobs: readonly string[];
  };
  words: string;
}

export interface WorksDef {
  row: { name: string; start: number };
  felt: number;
  after: number;
  abandon: number;
  warn: number;
  retry: number;
  answer: number;
  size: { w: number; h: number };
  /** Each stage: its name and its part, whichever of `parts` has the most material in reach. */
  stages: readonly { name: string; parts: readonly string[] }[];
  finished: { by: number; days: number; text: string };
  ruined: { by: number; days: number; text: string };
  memory: string;
  elder: string;
  kinds: readonly WorkKindDef[];
}

export interface WorksDefs {
  works: WorksDef;
}
