// What keeping, cooking, curing and coopering read from content `work.keep`, `work.cook`,
// `work.cure` and `work.cooper` (P5.3, P5.12, 5B Bundle 3, V-132).
export interface KeepDef {
  /** Rain on what lies out (P8 Slice 1, V-375 q1; keep `wet.ts`). */
  wet: {
    kinds: readonly string[];
    cloth: readonly string[];
    days: number;
    loss: number;
    burn: number;
  };
  place: { open: number; store: number; house: number; walled: number; below: number };
  warmth: readonly { under: number; times: number }[];
  below: number;
  week: number;
  haulFirst: number;
  haulBonus: number;
  words: { open: string; home: string };
  /** Weeks of past losses kept (`spoilWeek`). */
  history: number;
  /** A barrel cuts the rate of the food it covers to `times` of it; `holds` food a barrel. */
  barrel: { times: number; holds: number };
  /** The cellar dug under a larder that loses `need` of `kinds` (keep/cellar.ts); with a deep rock
   * face within `face` tiles of the green it is cut sideways into the face instead (6F Slice 6,
   * V-295 q3), `rock` the words for where, the first of `sizes` (across the face, into the rock,
   * rock walls included) that the rock holds; `word` the miners' work cutting it. */
  cellar: {
    kinds: readonly string[];
    need: number;
    why: string;
    face: number;
    rock: string;
    sizes: readonly (readonly number[])[];
    word: string;
  };
}

export interface CookDef {
  job: string;
  meal: string;
  /** Recipes best first (P5.3): a batch's worth of a `main` food and `sideCount` of a `side`. */
  recipes: readonly {
    id: string;
    item: string;
    main: readonly string[];
    side: readonly string[];
    sideCount: number;
  }[];
  /** Grades best first: a batch reaching `at` (cooking level plus the roll) leaves `memory`. */
  grades: readonly { id: string; at: number; memory: string }[];
  roll: number;
  stream: string;
  fineMemory: string;
  fuel: string;
  from: readonly string[];
  /** A batch's food value over the raw food's it is made from. */
  gain: number;
  batch: number;
  minutes: number;
  skilled: number;
  perPerson: number;
  prefer: number;
}

export interface CureDef {
  job: string;
  /** The smokehouse's reason; `{count}` is what spoiled. */
  why: string;
  need: { count: number };
  house: {
    size: number;
    near: number;
    material: string;
    cost: number;
    minutes: number;
    skilled: number;
  };
  from: readonly string[];
  batch: number;
  fuel: number;
  fuelItem: string;
  minutes: number;
  skilled: number;
  /** `want`: fresh meat and fish in the stores that make the mine seek salt; `why`: its reason. */
  salt: { item: string; per: number; makes: string; want: number; why: string; aditWhy: string };
  smoked: string;
}

export interface CooperDef {
  job: string;
  item: string;
  logs: number;
  minutes: number;
  skilled: number;
}

export interface PotterDef {
  job: string;
  /** Clay a pot takes (and bricks' `per` come from), of the `clayItem`. */
  clay: number;
  clayItem: string;
  pot: { item: string; minutes: number };
  brick: { item: string; per: number; minutes: number };
  fuel: number;
  fuelItem: string;
  /** The kiln: its square, its ring distance from the green (`near`: least, most), its building,
   * the spoiled grain (`need`) that plans it and the two reasons it gives ({count}). */
  kiln: {
    size: number;
    near: readonly number[];
    material: string;
    cost: number;
    minutes: number;
    skilled: number;
    need: number;
    why: string;
    whyWalls: string;
  };
  /** Food a pot covers, the share of its loss left, and the foods pots go under. */
  holds: number;
  times: number;
  kinds: readonly string[];
  skilled: number;
}
