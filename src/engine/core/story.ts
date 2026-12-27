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
  cause: 'neighbour' | 'dry' | 'crowd' | 'cave';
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
  /** A neighbour paid tribute (V-381) is `times` as likely to raid again for `years`. */
  lured: { times: number; years: number };
  turning: { perYear: number };
}

/** How a decision card's choice acts (Phase 8P Slice 2, V-392): a lever already in the game. */
export type CardLever =
  | 'law'
  | 'stock'
  | 'ask'
  | 'half'
  | 'grant'
  | 'stand'
  | 'build'
  | 'secret'
  | 'bell'
  | 'caves'
  | 'cairns'
  | 'lay'
  | 'bounty';

/** One choice on a card; with no `lever` it is Say nothing. */
export interface CardPlateDef {
  id: string;
  lever?: CardLever;
  law?: string;
  good?: string;
  to?: string;
  /** A law plate shows only while the law stands at one of these (it never loosens a law). */
  from?: readonly string[];
  under?: string;
  level?: number;
  /** A law plate goes one step from where the law stands towards `to`. */
  step?: boolean;
  /** Shown only on a card about one of these (a dark path, a trouble, who asks or what for). */
  cases?: readonly string[];
  name: string;
  cost: string;
  for?: Readonly<Record<string, string>>;
}

/** The words of prices and of who would go along with a law (card `price.ts`, V-430). */
export interface CardWordsDef {
  held: string;
  short: string;
  lack: string;
  food: string;
  make: string;
  bed: string;
  keep: string;
  keepOne: string;
  armed: string;
  unarmed: string;
  /** What whoever speaks for the valley would answer raiders (P8 Slice 5). */
  voice: string;
  who: Readonly<Record<'start' | 'all' | 'obeys' | 'grumbles' | 'refuses', string>>;
  arms: Readonly<Record<'start' | 'all' | 'obeys' | 'grumbles' | 'refuses', string>>;
}

/** A kind of decision card: the lines that raise it and its words and plates. */
export interface CardKindDef {
  id: string;
  name: string;
  lines: readonly string[];
  match?: Readonly<Record<string, string>>;
  /** Per line type, which of its actors the card is about (default the first). */
  actor?: Readonly<Record<string, number>>;
  kicker: string;
  title: string;
  titles?: Readonly<Record<string, string>>;
  body: string;
  plates: readonly CardPlateDef[];
}

export interface CardsDef {
  hour: number;
  week: number;
  rest: number;
  open: number;
  exempt: readonly string[];
  /** Kinds raised every time, rest limit or not: a second camp asks its own answer. */
  always: readonly string[];
  first: readonly string[];
  level: number;
  winter: { month: string };
  feud: { days: number; hour: number; dry: string; none: string };
  /** What came of a choice (Slice 3, V-395): followed `seasons` season ends; up to `shown`
   * results on a law; kinds that do not carry a result on (`stop`) or are not counted (`echo`). */
  came: {
    seasons: number;
    shown: number;
    stop: readonly string[];
    echo: readonly string[];
    because: string;
    caused: string;
    nothing: string;
  };
  words: CardWordsDef;
  kinds: readonly CardKindDef[];
}

export interface StoryDefs {
  storyteller: StorytellerDef;
  cards: CardsDef;
}
