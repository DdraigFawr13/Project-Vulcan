// What colonists lay out as fields: crops, soil and the rotation (P4.7, Phase 5B Bundle 2).

/** A crop (P4.7): sown in the named months, ripe `days` days later, lost to a frost under `frost`. */
export interface CropDef {
  id: string;
  name: string;
  item: string;
  sow: readonly string[];
  days: number;
  yield: number;
  frost: number;
  /** Soil taken from each reaped tile (fertility points); a negative draw gives soil back. */
  draw: number;
}

/** What colonists lay out as fields (P4.7, V-051, V-089). */
export interface FieldDef {
  name: string;
  /** The item sown, one a tile (P4.7). */
  seed: string;
  /** Siting: a block's score weights (`near` is per tile past the ring's edge), and how many of
   * the best are tried for a way in (fieldsite.ts); `silt` is added per tile a flood silted, so
   * after a flood the next field is drawn down onto the silt (6F Slice 9, V-312 q2). */
  weigh: { fertility: number; water: number; near: number; tries: number; silt: number };
  start: number;
  perMouth: number;
  /** A hungry winter breaks new ground (V-162, build/hungry.ts): after a winter with `days`
   * days at `hour` under the food plate, `more` field tiles a mouth, up to `most` in all. */
  hungry: { hour: number; days: number; more: number; most: number };
  reach: number;
  water: number;
  good: number;
  least: number;
  crops: readonly CropDef[];
  /** The courses a field takes in turn, crop ids (a crop may come twice). */
  rotation: readonly string[];
  /** Soil (Phase 5B Bundle 2, V-130): a tile's yield is the crop's x min(`most`, `base` + its
   * fertility) / 100; a field whose mean fertility is under `rest` rests a sowing window; on the
   * first day of `winter.month` every field tile gains `winter.gain`; on the first day of
   * `muck.month` the colony has `muck.fold` loads of muck for each animal kept in a pasture and
   * `muck.midden` for each midden, each worth `muck.gain` fertility on one tile. */
  soil: {
    base: number;
    most: number;
    rest: number;
    winter: { month: string; gain: number };
    muck: { month: string; gain: number; midden: number; fold: number };
  };
  /** Blight (V-130): a sown field with `start` wet days or more in the last `span` days has a
   * 1 in `oneIn` chance a day (1 in `repeatIn` if its crop grew there last year) of blight on one
   * tile; on a wet day while `spreadAt` wet days or more it spreads to each neighbouring field
   * tile at `spread` per cent, to at most `most` per cent of the field. Blighted tiles yield
   * nothing; a crop `early` per cent grown or more is cut at once, yielding its grown share. */
  blight: {
    span: number;
    start: number;
    spreadAt: number;
    oneIn: number;
    repeatIn: number;
    spread: number;
    most: number;
    early: number;
  };
  /** Dry spells (V-130): each day of weather `weather`, tiles of a sown field more than `near`
   * tiles from drinkable water lose `loss` per cent of yield (to `cap`) unless watered that day;
   * a farmer waters `tiles` tiles a trip, `minutes` a tile. */
  dry: { weather: string; near: number; loss: number; cap: number; tiles: number; minutes: number };
}
