// What the wild valley reads from content (wild.json, Phase 5 Bundle 2) and the creatures file.
import type { FightMagicDef } from './magic.ts';

/** A good left where an animal falls, or by a predator's kill. */
export interface LeftoverDef {
  item: string;
  count: number;
}

/** One kind of game: how many herds the valley holds, how it lives and what it leaves. */
export interface SpeciesDef {
  id: string;
  name: string;
  plural: string;
  /** Art kinds in a repeating pattern over a herd's animals (`hind` `hind` `stag`). */
  kinds: readonly string[];
  /** The print id (`wild.prints`) its feet leave. */
  print: string;
  /** Game laid where it falls, and the leftovers. */
  meat: number;
  leftovers: readonly LeftoverDef[];
  /** Tiles at which a person sets the herd running. */
  flee: number;
  perGame: number;
  size: readonly number[];
  /** Habitat: a biome, its weight (per hundred) towards the herd count, and for an edge biome
   * the tiles from a tree it may be placed within. */
  habitat: readonly { biome: string; weight: number; edge?: number }[];
  /** Terrain ids the herd stands on at placement (all open ground when left out). */
  ground?: readonly string[];
  /** With `ground`: a herd may stand on that ground within this many tiles of its biomes. */
  foot?: number;
  /** Weighted habitat tiles to a herd; herds = round(weighted tiles / perHerd). */
  perHerd: number;
  cap: number;
  breed: { months: readonly string[]; rate: number };
}

/** A predator: the creature whose biomes and names it takes, and what its carcass leaves. */
export interface PredatorDef {
  kind: string;
  name: string;
  creature: string;
  size: readonly number[];
  print: string;
  meat: number;
  leftovers: readonly LeftoverDef[];
}

export interface WildDef {
  species: readonly SpeciesDef[];
  predators: readonly PredatorDef[];
  prints: readonly { id: string; name: string }[];
  /** Grounds that take a print on a wet day. */
  soft: readonly string[];
  printHours: number;
  /** Hours between redraws of the chunks that took or lost prints (each redraw resends them). */
  printRedraw: number;
  /** Hunters leave each herd its last `spare`. */
  spare: number;
  place: { start: number; apart: number; radius: number; tries: number; spread: number };
  /** Minutes between steps; flight steps every `fleeEvery` and lasts `fleeFor` minutes. */
  move: {
    every: number;
    fleeEvery: number;
    trot: number;
    fleeFor: number;
    wander: number;
    reach: number;
  };
  winter: readonly string[];
  /** Herd sizes at which the line `wild.herdLow` is written: below this share (x/100) of the start. */
  low: number;
  /** A winter day's loss per animal, scaled by herd size over the species cap. */
  snowLoss: number;
  pack: {
    den: { from: number; radius: number; far: number };
    near: string;
    roam: number;
    offMap: number;
    offMapWinter: number;
    harsh: string;
    harshFactor: number;
    inValley: number;
    gameFull: number;
    snowFactor: number;
    snowMost: number;
    hungry: number;
    hungryEvery: number;
    visit: number;
    visitEvery: number;
    night: { from: number; to: number };
    least: number;
    returns: { month: string; chance: number };
    why: { harsh: string; winter: string; other: string };
    left: { dead: string; few: string };
    where: { edge: string; midden: string; flock: string; fold: string; camp: string };
  };
  where: Readonly<Record<string, string>>;
  /** The people's side (flee, fight, attack, tracks): distances are tiles, chances per cent. */
  folk: {
    sight: { day: number; night: number };
    night: { from: number; to: number };
    bold: readonly string[];
    timid: readonly string[];
    armed: readonly string[];
    together: number;
    den: number;
    beside: number;
    alone: number;
    attackAfter: number;
    prowl: number;
    witness: number;
    rounds: number;
    /** The cry (6B review q2): bold, armed grown-ups within `earshot` tiles, asleep or awake,
     * run to one a wolf falls on; the fight is fought `minutes` later, with whoever came. */
    cry: { earshot: number; minutes: number };
    strike: { base: number; perLevel: number; most: number };
    bite: { chance: number };
    hits: number;
    limp: number;
    tracks: { hours: number; ring: number; packDays: number };
    memories: { tracks: string; stood: string; attack: string; fought: string; ran: string };
    compass: readonly string[];
    when: readonly { from: number; to: number; word: string }[];
    words: {
      came: string;
      seen: string;
      last: string;
      alone: string;
      struck: string;
      slew: string;
      bitten: string;
      bitePart: string;
      unhurt: string;
    };
  };
}

/** The part of a creature entry the pack reads. */
export interface CreatureDef {
  id: string;
  /** How far it ranges, in cells of the Story Generator's world. */
  raidRange: number;
  biomes: readonly string[];
  names: readonly string[];
}

/** The fight (P8 Slice 2, V-376): content fight.json, see schemas-wild.ts FIGHT_SCHEMAS. */
export interface FightDef {
  courage: {
    stand: number;
    ready: number;
    high: number;
    low: number;
    besideMost: number;
    most: number;
    retell: number;
    weights: Readonly<Record<CourageReason, number>>;
    words: Readonly<Record<CourageWord, string>>;
  };
  carry: { near: number; words: string };
  parts: readonly { id: string; weight: number }[];
  weapons: readonly {
    id: string;
    wound: string;
    reach: number;
    severities: readonly number[];
    parts?: readonly { id: string; weight: number }[];
  }[];
  armour: readonly {
    item: string;
    covers: readonly string[];
    stops: readonly string[];
    turns: number;
    put: 'worn' | 'stand';
  }[];
  unarmed: string;
  bows: readonly { item: string; arrows: readonly string[] }[];
  arms: {
    memories: readonly string[];
    bitten: string;
    arrows: number;
    why: Readonly<Record<string, string>>;
    words: string;
    makes: readonly ArmsMake[];
  };
  break: {
    deep: string;
    fresh: number;
    outnumbered: number;
    words: { hurt: string; outnumbered: string };
  };
  /** P8 Slice 3 (V-378): the bell and where people go. */
  defence: {
    quiet: number;
    muster: number;
    room: number;
    /** Part 2 (V-385): the Defences row, its works, the guard and the drill. */
    row: { name: string; start: number };
    works: readonly string[];
    post: { near: number; strain: string; why: string; where: string };
    watch: { reach: number; rise: number; sight: number; why: string; where: string };
    /** Slice 5: the stake fence (`half` tiles each side of its gate) and the pit traps. */
    fence: {
      half: number;
      why: string;
      where: string;
      open: { outside: string; clear: string };
    };
    trap: { past: number; reach: number; why: string; where: string };
    guard: { wake: number; why: { post: string; watch: string } };
    drill: { weekday: number; hour: number; minutes: number; near: number; skill: string };
    next: Readonly<
      Record<
        'none' | 'calm' | 'post' | 'watch' | 'rack' | 'fence' | 'trap' | 'done' | 'low',
        string
      >
    >;
    /** Part 3 (V-386): weapon racks in the hall and the safe place, filled by stock levels. */
    rack: {
      piece: string;
      goods: readonly { good: string; items: readonly string[] }[];
      why: string;
      where: { hall: string; safe: string };
      made: string;
      took: string;
    };
    words: Readonly<
      Record<
        | 'by'
        | 'seen'
        | 'raiders'
        | 'outlaw'
        | 'none'
        | 'quiet'
        | 'player'
        | 'home'
        | 'calm'
        | 'fire'
        | 'fireOut',
        string
      >
    >;
    /** Part 4 (V-378 q1): the fight on the map takes in those within `near` tiles of a foe; the
     * blood a fight drew lies `blood` days. */
    look: { near: number; blood: number };
  };
  /** P8 Slice 8 (V-443). */
  magic: FightMagicDef;
  raid: {
    words: Readonly<
      Record<'spare' | 'struck' | 'turned' | 'hit' | 'many' | 'broke' | 'away', string>
    >;
  };
}

/** One thing an arms trade makes (fight.json `arms.makes`). */
export interface ArmsMake {
  item: string;
  job: string;
  count: number;
  minutes: number;
  from: readonly (readonly { kind: string; count: number }[])[];
  /** Made only for a weapon rack, never for one person (P8 Slice 3 part 3). */
  rack?: boolean;
}
export type CourageReason =
  | 'bold'
  | 'armed'
  | 'beside'
  | 'kin'
  | 'spirits'
  | 'timid'
  | 'low'
  | 'wounded'
  | 'outnumbered'
  | 'militia'
  | 'feared';
type CourageWord =
  | Exclude<CourageReason, 'bold' | 'timid'>
  | 'spell'
  | 'unarmed'
  | 'alone'
  | 'short'
  | 'child'
  | 'stood'
  | 'ran';

export interface WildDefs {
  wild: WildDef;
  fight: FightDef;
  creatures: readonly CreatureDef[];
}
