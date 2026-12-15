// What the needs, goods and people's daily round read from content: Vulcan's life file (P2.2)
// and the forked items list. Need values run from 0 to `scale`; rates are per game hour.
import type { TripDials } from './trip.ts';
import type { MillDef } from './mill.ts';
import type { ArtifactParts } from './cunning.ts';
import type { FieldDef } from './fielddef.ts';
import type { RoadsDef, StoresDef } from './ground.ts';
import type { MasonryDef, RoofsDef } from './masonry.ts';
import type { CookDef, CooperDef, CureDef, KeepDef, PotterDef } from './food.ts';

export interface NeedDef {
  id: string;
  name: string;
  /** Fall an hour; under `low` a warning line; under `seek` they go to put it right. */
  fall: number;
  low: number;
  seek: number;
  lowWord: string;
  okWord: string;
  /** Its share of the mood. */
  weight: number;
  /** Its warning line is notable once a person a day (V-092). */
  quiet?: boolean;
  asleepFall?: number; // falls this much an hour asleep, not `fall`
  /** The memory gained while under the line (V-154). */
  memory?: string;
  /** What a person under the line thinks (V-154). */
  thoughts: readonly string[];
}

export interface LifeDef {
  scale: number;
  /** How far above `low` a need must get back to be met again. */
  again: number;
  /** How far a person sees: tiles on the same level, besides the same house (needs `sees`). */
  sight: number;
  needs: readonly NeedDef[];
  /** Each need's value on arrival, in the order of `needs`. */
  start: readonly number[];
  sleep: { bed: number; bedroll: number; ground: number; from: number; to: number; wake: number };
  beauty: { neutral: number; perPoint: number; rate: number; outdoors: number };
  privacy: { gain: number; perOther: number };
  warmth: {
    comfort: number;
    bedroll: number;
    rise: number;
    catchUp: number;
    perDegree: number;
    below: number;
  };
  relax: { from: number; gain: number; company: number; reach: number };
  /** Food each item kind gives when one is eaten. */
  eat: Readonly<Record<string, number>>;
  /** Kinds eaten only when hungry with nothing else to reach (seed grain, P4.7). */
  lastResort: readonly string[];
  seedAt: number; // a kind of last resort is eaten only with Food at or under this
  /** A bite taken along after a far walk to eat (V-230), or packed at day's start (V-270). */
  bite: { far: number; most: number; days: number };
  /** Mood words, highest first. */
  mood: readonly { word: string; at: number }[];
  cart: {
    kind: string;
    goods: readonly { kind: string; count: number }[];
    bedroll: string;
  };
  /** Memories (V-091, V-154): a fresh one's mood points count `weight` times in the mood; the
   * weight bands, the run that makes one heavy, the same-food rule and the fallback thoughts. */
  memory: {
    weight: number;
    heavy: number;
    lasting: number;
    lingerDays: number;
    spellDays: number;
    windowDays: number;
    recentHours: number;
    sameFood: { days: number; kinds: number; memory: string };
    thoughts: { none: readonly string[]; good: readonly string[]; bad: readonly string[] };
  };
  /** Points the warmth warning line moves by a trait, or by each held memory (V-046, P4.8). */
  warmthLine: {
    traits: Readonly<Record<string, number>>;
    memories: Readonly<Record<string, number>>;
  };
  /** Most of one kind a tile's stack holds (`default` for the rest). */
  stacks: Readonly<Record<string, number>>;
}

/** The forked items list (items.json): only what goods and the screen read. */
export interface ItemDef extends ArtifactParts {
  id: string;
  name: string;
  kind: string;
  /** The group it counts under for stock levels (food, timber...). */
  good: string;
  /** A cooked dish (items.json): eaten in preference to raw food (work.cook). */
  cooked?: boolean;
  /** Food's loss a 28-day month or a day, as a share (keep spoil.ts, P5.12). */
  spoilPerMonth?: number;
  spoilPerDay?: number;
  /** An ingot names the ore it is smelted from (Bundle 3). */
  ore?: string;
  /** A tool: its kind (tools.json) and material. */
  tool?: { kind: string; material: string };
}

/** The colony's work (work.json, P2.4): stock levels (the player's lever), felling, carrying,
 * the store and working hours. */
export interface WorkDef {
  stock: readonly {
    good: string;
    name: string;
    levels: readonly { id: string; word: string; count: number }[];
    start: string;
  }[];
  fell: { job: string; minutes: number; skilled: number; camp: number; reach: number };
  quarry: {
    job: string;
    good: string;
    minutes: number;
    skilled: number;
    camp: number;
    reach: number;
  };
  /** Mining (P4.1): minutes per shaft level, rock or earth tile and vein tile; the first level's
   * ladder; ore per ingot (placeholder until Bundle 3); the floor digging leaves. */
  mine: {
    job: string;
    shaft: number;
    dig: number;
    vein: number;
    skilled: number;
    ladder: Readonly<Record<string, number>>;
    floors: { stone: string; earth: string; bank: string };
    near: number;
    /** Tiles kept clear of a plan sent back or a shaft spent; the most walking multiplier a
     * shaft's ground may have (1: plain); the shaft plan's sentence and the taking-up words. */
    avoid: number;
    walk: number;
    /** The most tiles one search tunnel runs (V-215). */
    search: number;
    why: string;
    /** Rock behind a face that takes an adit (V-307), and an adit plan's reason. */
    deep: number;
    aditWhy: string;
    words: Record<'sink' | 'tunnel' | 'search' | 'mine' | 'clay' | 'cellar', string>;
    /** V-227: tiles from the green past which a miner packs food for `days` and a bedroll; days a
     * plan is held with nothing sunk before the next free miner may take it; why a plan not begun
     * in a season waits. */
    pack: number;
    days: number;
    wait: number;
    waits: { ladder: string; far: string; nobody: string };
  };
  /** Scouting (6W Slice 4, V-205): the colony wants a scout when the stock of one of `goods`
   * plus its known sources within `reach` of the store (and round finds) is under its level; the
   * scout makes for the unknown edge at most `far` tiles out, turns home after `leg` days on a
   * leg, is home within `home` tiles of the store; a trip with no word waits `wait` days; people
   * with one of `traits` go first; trips, camps and their troubles in `TripDials`. */
  scout: TripDials & {
    job: string;
    reach: number;
    far: number;
    leg: number;
    home: number;
    wait: number;
    traits: readonly string[];
    goods: readonly { good: string; kinds: readonly string[]; find: string; unit: string }[];
  };
  forage: {
    job: string;
    good: string;
    minutes: number;
    skilled: number;
    reach: number;
    regrowDays: number;
    months: readonly string[];
    /** Herb clumps (Bundle 6): the plate's good, the months they grow, days to grow back. */
    herbs: { good: string; months: readonly string[]; regrowDays: number };
  };
  /** Farming (P4.7): minutes to sow or reap a tile, or to spread a load of muck on one at skill `skilled`. */
  farm: { job: string; sow: number; reap: number; muck: number; skilled: number };
  /** Hunting (P5.4a): stalking within `near` tiles, a kill chance (per cent) every `every` minutes
   * of `chance` + `perLevel` per level of skill, at most `most`; `snare` species are snared, not
   * stalked, one every `every` minutes; prints under `follow.hours` old are followed `ahead`
   * tiles on; the pack is hunted in twos by those putting Hunt above priority `pack.level`. */
  hunt: {
    job: string;
    /** Most hunters on game at once (the pack is hunted besides). */
    crew: number;
    /** Hunting is taken up when food is under this per cent of its Food plate, and given up when it is full. */
    from: number;
    near: number;
    every: number;
    chance: number;
    perLevel: number;
    most: number;
    snare: { species: readonly string[]; every: number };
    follow: { hours: number; ahead: number };
    pack: { level: number };
  };
  /** Fishing: a catch of `count` each `every` minutes at `chance` + `perLevel` per level (per
   * cent, at most `most`), from the bodies of water listed (the map's `WATER` names) within `reach`. */
  fish: {
    job: string;
    /** Most anglers at once. */
    crew: number;
    /** Fishing is taken up under this per cent of the Food plate, and given up when it is full. */
    from: number;
    every: number;
    chance: number;
    perLevel: number;
    most: number;
    count: number;
    water: readonly string[];
    reach: number;
  };
  /** The midden: sited `past` tiles beyond the town ring, `apart` tiles from houses, fields and
   * water, on ground walking at most `walk`. */
  midden: { past: number; apart: number; walk: number };
  fire: FireDef;
  doing: Readonly<Record<string, string>>;
  haul: { load: number; kinds: readonly string[]; midden: readonly string[] };
  store: { width: number; height: number; most: number };
  /** Minutes before someone who found no work looks for it again (speed pass part 2). */
  look: { again: number; child: number };
  hours: { from: number; to: number };
  priority: {
    jobs: readonly string[];
    start: number;
    words: readonly string[];
    /** Trade headings on the Work sheet, each folding the rows of its `jobs` (V-071). */
    headings: readonly { name: string; jobs: readonly string[] }[];
  };
  learn: { start: number; perLevel: number };
  /** Keeping food (P5.12, V-132): spoiling by place, warmth and keeping (content `work.keep`). */
  keep: KeepDef;
  cook: CookDef;
  /** Curing and coopering (5B Bundle 3, V-132): the smokehouse, the curer and the cooper. */
  cure: CureDef;
  cooper: CooperDef;
  potter: PotterDef;
}

/** One part colonists build (buildings.json, P3.1 and P3.2): a tile of one material. */
export interface PartDef {
  id: string;
  name: string;
  kind: 'wall' | 'floor' | 'door' | 'stair' | 'road';
  material: string;
  cost: number;
  also?: { material: string; cost: number }; // a second, after the first (daub: clay, then logs)
  minutes: number;
  walk?: number; // a road part's own step cost in tenths (6D stepping stones), else walking.road
  art: string;
}

/** What colonists build (buildings.json): the job, its skill dial and the parts. */
export interface BuildingsDef {
  job: string;
  skilled: number;
  downShare: number;
  parts: readonly PartDef[];
  house: HouseDef;
  roofs: RoofsDef; // 6B Bundle 3 (P6.11): roofs and the thatcher (core/masonry.ts)
  masonry: MasonryDef; // 6B Bundle 3 part 2 (P6.9, P6.11): mason, lime, stages (core/masonry.ts)
  smithy: {
    name: string;
    start: number;
    depth: number;
    length: number;
    near: number;
    floor: string;
    pieces: readonly string[];
  };
  roads: RoadsDef; // P5.10: the Roads row and how a stretch is chosen (build/roads.ts)
  town: { ring: number; step: number; most: number };
  stores: StoresDef; // 5B Bundle 1 (V-129): stores by kind, sited from need (build/stores.ts)
  well: { kind: string; walk: number; days: number; from: number; near: number };
  mill: MillDef; // 5B Bundle 4 (V-133): the quern, the mill and baking (core/mill.ts)
  field: FieldDef;
  rooms: RoomsDef;
  furniture: FurnitureDef;
}

/** A house size or stage (P3.7, P3.8): a w by h footprint of walls round a floor. */
export interface SizeDef {
  id: string;
  name: string;
  w: number;
  h: number;
  sleeps: number;
}

/** What colonists build a house of and the sizes they choose from (P3.7, V-051). */
export interface HouseDef {
  name: string;
  start: number;
  near: number;
  reach: number;
  walls: readonly string[];
  door: string;
  floor: string;
  sizes: readonly SizeDef[];
  stage: SizeDef;
  /** The most rooms a house grows to for privacy (the house itself counted). */
  private: number;
}

/** How a room is scored when asked (P3.3). */
export interface RoomsDef {
  hearthBelow: number;
  most: number;
  perSize: number;
  top: number;
  crowd: { tiles: number; beauty: number };
  bare: number;
  floors: Readonly<Record<string, number>>;
  roles: readonly { id: string; name: string; beds: number }[];
  looks: readonly { at: number; word: string }[];
  /** What a room of a role lacks, in the order it is made (P3.4). */
  wants: readonly {
    role: string;
    kinds: readonly { kind: string; per: 'sleeper' | 'room' }[];
  }[];
}

/** One kind of furniture (P3.4): its cost in the furniture material and its work at crafting 0. */
export interface FurnitureKind {
  id: string;
  name: string;
  cost: number;
  minutes: number;
  art: string;
  beds: number;
  seats: number;
  place: 'wall' | 'middle' | 'beside table' | 'bed foot' | 'centre';
  /** P3.6: a kind made by another job than carpentry (a hearth, by builders), of its own
   * material, where it stands. */
  job?: string;
  material?: string;
  also?: { material: string; cost: number };
}

/** Fire and fuel (work.json `fire`, P3.6). */
export interface FireDef {
  fall: number;
  radius: number;
  fuels: readonly {
    id: string;
    item: string;
    minutes: number;
    heat: number;
    banked: { heat: number; rate: number };
  }[];
  split: { from: string; fuel: string; per: number; minutes: number };
  tend: { low: number; top: number; topBelow: number; idle: number; near: number };
  /** 6B room air (P6.10): tenths of a degree; `rise` and `leak` per mille an hour. */
  air: { rise: number; open: number; leak: Readonly<Record<string, number>> };
}

/** Carpentry and furniture (buildings.json `furniture`, P3.4). */
export interface FurnitureDef {
  job: string;
  skilled: number;
  material: string;
  stream: string;
  roll: number;
  kinds: readonly FurnitureKind[];
  /** Highest first: the first whose `at` a quality score reaches. */
  quality: readonly { id: string; word: string; at: number; beauty: number }[];
}

/** The forked jobs list (jobs.json): only what work reads. */
export interface JobDef {
  id: string;
  name: string;
  skill?: string;
  /** The piece or station the work is done at (a furniture kind or a station kind). */
  workplace?: string;
  perWorkplace?: number; // how many may work one workplace at once (herding: one flock)
  outputs?: Readonly<Record<string, number>>; // what an hour of the work yields (jobs.json)
  requirements: Readonly<Record<string, number>>;
}

/** A memory a person can hold (memories.json, V-091): its mood points, days it lasts and text. */
export interface MemoryDef {
  id: string;
  mood: number;
  decayDays: number;
  text: string;
  /** How many of it can be held at once (one when absent). */
  stacks?: number;
  /** How much it touches a person (1 when absent, V-154). */
  weight?: number;
  /** What a run of it becomes when heavy, and what came ("Hungry"). */
  heavy?: { name: string; came: string };
  thoughts?: readonly string[];
  heavyThoughts?: readonly string[];
}
