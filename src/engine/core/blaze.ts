// Fires that spread (P8 Slice 6, V-383): content blaze.json, see src/content/schemas-blaze.ts for
// what each field means.

/** One row of the fire table: minutes to catch by weather (0: never), minutes it burns, and the
 * buckets that put it out once it burns full. */
export interface BurnsDef {
  dry: number;
  rain: number;
  snow: number;
  burns: number;
  quench: number;
}

export interface BlazeDef {
  dry: number;
  reach: { still: number; gale: number };
  things: Readonly<Record<string, BurnsDef>>;
  walls: Readonly<Record<string, string>>;
  pile: { store: string; burn: number };
  saves: number;
  sparks: { pieces: readonly string[]; beside: number };
  see: { day: number; night: number; smoke: number };
  line: { people: number; near: number; grows: number; damp: number; beside: number };
  burns: {
    line: number;
    rescue: number;
    caught: number;
    light: string;
    deep: string;
    parts: readonly string[];
  };
  out: number;
  hard: readonly string[];
  soft: readonly string[];
  torch: number;
  memories: Readonly<Record<'home' | 'line' | 'rescued' | 'blame' | 'forgive' | 'shame', string>>;
  words: Readonly<Record<string, string>>;
}

export interface BlazeDefs {
  blaze: BlazeDef;
}
