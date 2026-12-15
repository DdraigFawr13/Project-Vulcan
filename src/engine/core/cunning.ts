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
}

export interface CunningDefs {
  cunning: CunningDef;
}
