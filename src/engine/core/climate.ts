// The content the weather and aura spots read (src/content/schemas-climate.ts and the `aura` dials
// in terrain.json), and the aura spots kept in the map.

/** A forked weather kind (src/content/data/weather.json). */
export interface WeatherDef {
  id: string;
  name: string;
  seasonWeights: Readonly<Record<string, number>>;
}

/** Vulcan's seasons file: how the weather kinds play out day by day. */
export interface SeasonsDef {
  months: readonly number[];
  change: number;
  jitter: number;
  rainfall: number;
  kinds: readonly {
    weather: string;
    shift: number;
    wet: number;
    words: readonly { below: number; words: string }[];
  }[];
  snowMelt: number;
  snowShare: number;
  /** Freezing degree-days a lake's shallow and deep tiles need to freeze; running water (V-150)
   * freezes later: `stream` and `river` tiles need their own counts. Springs never freeze. */
  ice: {
    shallow: number;
    deep: number;
    stream: number;
    river: number;
    thaw: number;
    cap: number;
    over: number;
  };
  /** The river's level, spate and floods (6F Slice 1, V-275): content schemas-climate.ts. */
  river: {
    keep: number;
    rain: number;
    shower: number;
    melt: number;
    days: number;
    spate: number;
    ease: number;
    bank: number;
    spread: number;
    reach: number;
    drain: number;
    wade: number;
    crosses: readonly string[];
    soft: readonly string[];
    fallDays: number;
    crossing: {
      reach: number;
      swept: number;
      drown: number;
      why: string;
      what: string;
      drowned: string;
    };
    silt: { years: number; gain: number };
    spoil: readonly string[];
  };
}

export type AuraSite = 'peak' | 'spring' | 'wood' | 'lake' | 'cavern' | 'obsidian';

/** terrain.json `generator.aura`. */
export interface AuraDials {
  base: number;
  cell: number;
  strength: readonly number[];
  radius: number;
  falloff: number;
  count: readonly number[];
  spacing: number;
  margin: number;
  peakShare: number;
  wood: { reach: number; trees: number };
  lake: number;
  cavern: { reach: number; open: number };
  deepLevel: number;
  sites: readonly { site: AuraSite; school: string; words: string; deep?: boolean }[];
}

/** A place of strong aura: its school, the kind of place, where, and its strength at the middle. */
export interface AuraSpot {
  school: string;
  site: AuraSite;
  x: number;
  y: number;
  z: number;
  strength: number;
}

/** The forked biome table (src/content/data/biomes.json); only the fields the map reads. */
export interface BiomesDef {
  biomes: readonly { id: string; name: string; fertility: number; forest?: boolean }[];
  rules: {
    temperatureBands: readonly number[];
    rainfallBands: readonly number[];
    table: readonly (readonly string[])[];
    alpineElevation: number;
    swampRainfall: number;
    swampMinTemp: number;
    /** Biomes that need frost-free winters, and what they become without them. */
    frostFree: { fallback: Readonly<Record<string, string>> };
  };
}
