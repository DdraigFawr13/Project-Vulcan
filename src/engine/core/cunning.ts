// What the cunning crafts read from content (cunning.json, P7 Slice 6, V-343): the still and its
// draughts. Detail: docs/STILL_AND_WARDS.md.

/** A draught the still makes: its `id`, the item it `makes`, what it takes `from` the store and
 * its name in a line. */
export interface DraughtDef {
  id: string;
  makes: string;
  from: Readonly<Record<string, number>>;
  name: string;
  /** `lame`: made only while a beast is lame and none is held (the beast salve, part 4b). */
  only?: 'lame';
}

export interface CunningDef {
  /** The still (V-343 q1): the furniture `piece`; worked only by a taught Gifted of one of
   * `schools` or a hedge-witch who stayed, `minutes` a draught, costing them one cast of rest;
   * `wrong` in 100 go wrong when drunk. The sleeping draught: at `sleep.hour` a grown-up asleep
   * with rest under `below` drinks one and wakes rested; gone wrong, they sleep until `till`. */
  still: {
    piece: string;
    schools: readonly string[];
    minutes: number;
    wrong: number;
    recipes: readonly DraughtDef[];
    sleep: { hour: number; below: number; till: number };
    words: Readonly<Record<string, string>>;
  };
  enchant: EnchantDef;
  ward: WardDef;
  curse: CurseDef;
  relic: RelicDef;
}

/** One school's enchantment (V-343 defaults): what it `gives` and what it `costs` (words for the
 * item page and the made line), the `gift` and `cost` kinds the engine knows, 1 in `odds` hours
 * that the cost fires (0: it never rolls), and `what` the cost line says the holder suffered. */
export interface CharmDef {
  gift: string;
  cost: string;
  odds: number;
  gives: string;
  costs: string;
  what: string;
}

/** Enchanting at the smithy (V-343 q2): `minutes` at the forge, `dig` within `near` tiles of an
 * aura spot for a `stone`; one of `rare` and one of `parts` from the store; the gifts' sizes: `warm` degrees,
 * `speed` per cent, `slow` the walking pace per cent, `pail` times the rows watered. */
export interface EnchantDef {
  minutes: number;
  dig: number;
  near: number;
  stone: string;
  rare: readonly string[];
  parts: readonly string[];
  warm: number;
  speed: number;
  slow: number;
  pail: number;
  schools: Readonly<Record<string, CharmDef>>;
}

/** Wards (V-343 q3 and defaults): carved by a taught Gifted of `schools`, `minutes` beside the
 * door, one a season; a household asks at `hour` after a misfortune (`after`: its words by what
 * it wards against) and pays one of `pay` from the store; beasts keep `ground` tiles off the door,
 * a catching sickness gets in 1 in `sick` as often. */
export interface WardDef {
  schools: readonly string[];
  minutes: number;
  hour: number;
  ground: number;
  sick: number;
  pay: readonly string[];
  after: Readonly<Record<string, string>>;
  /** Part 4: the words of an ask against witchcraft from fear of a Gifted ({name}, {witch}). */
  feared: string;
}

/** Bought curses (V-343 q4, q5 and defaults; part 4): the `ill` a curse lays (a wasting fever
 * that never kills by itself); a buyer holds one of `buyers`' traits; goods of `pay` from the
 * store go to the witch's stash; a buyer drinking at the tavern boasts of it `boast` per cent an
 * evening; `fell` is the fever's how; `how` the words of each way a curse is traced. */
export interface CurseDef {
  ill: string;
  buyers: readonly string[];
  /** Memories that hold a grudge a curse can be bought on: bad blood and the avenger's wrongs. */
  grudges: readonly string[];
  pay: readonly string[];
  boast: number;
  fell: string;
  how: Readonly<Record<'boast' | 'moot' | 'ward', string>>;
  /** Part 4b: the words of each harm (`fever`, a field `row` soured, a `beast` lamed); a soured
   * tile yields `sour` per cent; a lamed beast not salved within `lame.days` is marked to be put
   * down, and at `lame.salve` o'clock a salve in the store is rubbed in; the cunning one finds
   * stashes of those on `find`'s paths; `deeds` the words of her paid cunning. */
  harms: Readonly<Record<'fever' | 'row' | 'beast', string>>;
  sour: number;
  lame: { days: number; salve: number };
  find: readonly string[];
  deeds: Readonly<Record<'ease' | 'find' | 'birth', string>>;
}

/** Artifacts (P7 Slice 7 part 2, V-354 q3 and defaults): found 1 in `odds` of a curio, a great
 * flood's wrack, the deepest level first reached and a robbed grave, at most one every `gap` days;
 * each day at `hour` a held one's costs roll: envy and theft 1 in `days` (once a season each), its
 * curse 1 in `curse`; `envy` the memory of the one who covets it; `fall` a curse's fall; `words`
 * where each source's find was made. */
export interface RelicDef {
  odds: Readonly<Record<RelicSource, number>>;
  gap: number;
  hour: number;
  days: number;
  curse: number;
  envy: string;
  /** The awakenings.json entry a kept thing wakes a gift by. */
  awaken: string;
  fall: string;
  words: Readonly<Record<RelicSource, string>>;
}

export type RelicSource = 'curio' | 'wrack' | 'deep' | 'grave';

/** An artifact item (items.json, P7 Slice 7): its forms, its gifts and its costs. */
export interface ArtifactParts {
  forms?: readonly string[];
  effects?: readonly { kind: string; value?: number; attribute?: string; bonus?: number }[];
  downsides?: readonly ('envy' | 'theftDraw' | 'curse')[];
}

export interface CunningDefs {
  cunning: CunningDef;
}
