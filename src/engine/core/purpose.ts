// A valley with a purpose (Phase 8P Slice 5, V-418): content purpose.json, the founding promise and
// the season's aims. See src/content/schemas-purpose.ts for what each field means.

/** What in a founder makes them ask for a promise, each with its weight. */
export interface PromiseFrom {
  home?: Readonly<Record<string, number>>;
  traits?: Readonly<Record<string, number>>;
  values?: readonly { value: string; least?: number; most?: number; weight: number }[];
  top?: Readonly<Record<string, number>>;
  best?: readonly { at: number; weight: number }[];
  knows?: { skill: string; at: number; weight: number };
  /** Their people's custom for a law. */
  custom?: { law: string; is: string; weight: number };
}

export interface PromiseKindDef {
  id: string;
  name: string;
  group: string;
  sets: readonly { law: string; to: string }[];
  /** The line its law waits for (the day a lord claims the valley); at once when left out. */
  waits?: string;
  says: string;
  breaks: Readonly<Record<string, readonly string[]>>;
  /** What breaks it beside the player's own hand. */
  fails?: 'hungry' | 'untaught';
  if: string;
  tally: { lines: readonly string[]; nouns: readonly string[] };
  from: PromiseFrom;
}

export interface AimLever {
  lever: 'stock' | 'build' | 'law' | 'ask';
  id: string;
  to: string;
  /** Where it stands already at as much or more: left alone. */
  unless?: readonly string[];
}

export type AimMeasure =
  'homes' | 'stock' | 'store' | 'ask' | 'beds' | 'tavern' | 'pupil' | 'iron' | 'arms';

export interface AimKindDef {
  id: string;
  group: string;
  weight: number;
  name: string;
  why: string;
  says: string;
  back: string;
  now: string;
  /** `now`, once what it asks for has been broken since it was taken. */
  broke?: string;
  seasons?: readonly string[];
  measure: AimMeasure;
  good?: string;
  /** The ore whose seam it waits for. */
  seam?: string;
  under?: number;
  target: number;
  /** Days of food in store: at least this many (`beds`), or fewer (`store`). */
  food?: number;
  last?: boolean;
  levers: readonly AimLever[];
  art: string;
}

export interface PurposeDef {
  promise: {
    plates: number;
    days: number;
    broken: { by: number; days: number; text: string };
    kept: { by: number; days: number; text: string };
    memories: { broken: string; carried: string };
    card: { kicker: string; title: string; body: string; none: { name: string; cost: string } };
    because: {
      home: Readonly<Record<string, string>>;
      value: Readonly<Record<string, string>>;
      loose: string;
      trait: string;
      top: string;
      best: string;
      knows: string;
      custom: string;
    };
    kinds: readonly PromiseKindDef[];
  };
  aim: {
    most: number;
    days: number;
    rest: number;
    memory: string;
    head: string;
    body: string;
    kinds: readonly AimKindDef[];
  };
}

export interface PurposeDefs {
  purpose: PurposeDef;
}
