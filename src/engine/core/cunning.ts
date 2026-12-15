// What the cunning crafts read from content (cunning.json, P7 Slice 6, V-343): the still and its
// draughts. Detail: docs/STILL_AND_WARDS.md.

/** A draught the still makes: its `id`, the item it `makes`, what it takes `from` the store and
 * its name in a line. */
export interface DraughtDef {
  id: string;
  makes: string;
  from: Readonly<Record<string, number>>;
  name: string;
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
}

export interface CunningDefs {
  cunning: CunningDef;
}
