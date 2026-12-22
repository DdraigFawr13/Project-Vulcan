// The storyteller's content (P8 Slice 4, V-380): content storyteller.json, see
// src/content/schemas-story.ts for what each field means.

/** One temper of a valley: from how many hostile record lines, its factor on the pace. */
export interface TemperDef {
  id: string;
  from: number;
  factor: number;
  /** Its words on the settling line; `{lines}` names the record's lines. */
  words: string;
}

/** A threat kind the storyteller may draw: its weight, the cause it needs, whether defences cut
 * its odds. */
export interface ThreatKindDef {
  id: string;
  weight: number;
  cause: 'neighbour';
  defences: boolean;
}

export interface StorytellerDef {
  hour: number;
  quietYear: number;
  pace: { base: number; person: number; wealth: number; most: number };
  temper: {
    hostile: readonly { kind: string; word: string }[];
    kinds: readonly TemperDef[];
    line: string;
  };
  breather: { none: number; back: number };
  quiet: { days: number; lines: readonly string[] };
  deaths: readonly string[];
  wealth: {
    goods: Readonly<Record<string, number>>;
    items: Readonly<Record<string, number>>;
    skip: readonly string[];
    beast: number;
  };
  defences: { most: number; works: readonly { kind: string; cut: number }[]; racked: number };
  kinds: readonly ThreatKindDef[];
  wait: number;
  turning: { perYear: number };
}

export interface StoryDefs {
  storyteller: StorytellerDef;
}
