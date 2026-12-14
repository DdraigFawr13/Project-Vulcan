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
    /** Days of levels the River sheet shows (6F Slice 8). */
    shown: number;
    crossing: {
      reach: number;
      swept: number;
      drown: number;
      why: string;
      what: string;
      drowned: string;
    };
    silt: { years: number; gain: number };
    /** A great flood moves the river (6F Slice 7, V-304): content schemas-climate.ts. */
    great: {
      over: number;
      bend: number;
      apart: number;
      neck: number;
      skip: number;
    };
    spoil: readonly string[];
  };
  /** Hard weather (6F Slice 2, V-283): content schemas-climate.ts. */
  storms: {
    drought: {
      days: number;
      from: string;
      to: string;
      wither: number;
      witherTo: string;
      streams: number;
      well: number;
      carry: number;
    };
    gale: {
      weather: string;
      warm: number;
      chance: number;
      trees: number;
      thatch: number;
      hurdles: number;
      parts: readonly string[];
    };
    thunder: {
      from: string;
      to: string;
      heat: number;
      hail: number;
      flatten: number;
      bolt: number;
      roof: number;
      burn: number;
      /** Lightning picks among this many of the highest lone trees (V-318). */
      among: number;
    };
    snowedIn: { share: number; days: number };
    rockfall: {
      cold: number;
      warm: number;
      rainDays: number;
      perThousand: number;
      most: number;
      roll: number;
    };
    hurt: { chance: number; deep: number };
    hour: number;
    lore: {
      hour: number;
      base: number;
      decade: number;
      level: number;
      year: number;
      most: number;
    };
  };
  /** Living with the river (6F Slice 3, V-287): content schemas-climate.ts. */
  living: {
    memory: string;
    seen: number;
    below: number;
    bank: { over: number; most: number };
    lose: readonly { part: string; over: number; chance: number }[];
    stone: { years: number; trade: string };
    foul: { minutes: number; how: string };
    finds: { tiles: number; chance: number; kind: string; list: readonly string[] };
    ice: {
      days: number;
      thin: number;
      breaks: number;
      drown: number;
      what: string;
      drowned: string;
    };
  };
  /** Ditches and the mill leat (6F Slice 4, V-291). */
  ditch: {
    carry: number;
    most: number;
    dig: number;
    clear: number;
    near: number;
    remember: number;
    memory: string;
    withered: string;
    pond: number;
    /** The month ditches silt. */
    silt: string;
  };
  /** Shaping the land (6F Slice 5, V-292): drained marsh, levelled plots, washed fields and
   * terraces. */
  shape: {
    drain: {
      tiles: number;
      least: number;
      reach: number;
      days: number;
      back: number;
      ground: string;
      refuse: readonly string[];
    };
    level: { part: string };
    wash: { days: number; rise: number; soil: number };
    terrace: { part: string };
  };
  /** Into the mountains (6F Slice 6, V-295): props, cave-ins and mine floods. */
  under: {
    prop: { item: string; hold: number; rot: number };
    fall: {
      odds: number;
      wet: number;
      times: number;
      thaw: number;
      killed: number;
      hurt: FallHurt;
    };
    flood: { rain: number; dry: number; seep: number; reach: number };
    /** Bad air, the lost and the knockers (V-272 q8; workings `air.ts`, `lost.ts`, `knock.ts`). */
    air: { level: number; far: number; odds: number; reach: number; hours: number; faint: number };
    lost: { far: number; odds: number; dark: number; missed: number; sight: number; days: number };
    knock: {
      belief: string;
      strength: number;
      escape: number;
      heard: string;
      shrine: number;
      near: number;
      kind: string;
    };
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

/** How a cave-in hurts (seasons.json `under.fall.hurt`): the wound kind, the parts it may strike,
 * the hurt line's words and where, and the death's words. */
export interface FallHurt {
  wound: string;
  parts: readonly string[];
  what: string;
  where: string;
  at: string;
  died: string;
}
