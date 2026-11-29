// What engine outlaw reads from content (defy.json `outlaw`, 6E Slice 3, V-261).

export interface OutlawDef {
  /** The camp's day is worked out at this hour. */
  hour: number;
  /** Where a camp goes: a tile `reach` or more from the green, with `trees` trees or logs within
   * `near`, and water within `water`. */
  site: { reach: number; trees: number; near: number; water: number };
  /** Below this many degrees the camp's fire is lit, and its smoke is seen from `smoke` tiles
   * (else from life.json `sight`). */
  fire: number;
  smoke: number;
  /** Food at the camp in store items: `eat` a member a day, `start` a member brings, and the per
   * cent of a day's eating the land gives each member by season. */
  food: { eat: number; start: number; yield: Readonly<Record<string, number>> };
  /** Poaching in the lord's forest when food is short and the forest's middle is within
   * `reach`: `food` a member, once in `every` days. */
  poach: { reach: number; food: number; every: number };
  /** A raid at `hour` when the camp holds under `below` days' food: `count` items a member, once in
   * `every` days. */
  raid: { below: number; hour: number; count: number; every: number };
  /** Followers: grown-ups under `age`, one in `every` days, `max` at the camp. */
  join: { age: number; every: number; max: number };
  /** Kin bring food at `hour` when the camp holds under `below` days': `count`, once in
   * `every` days. */
  help: { below: number; every: number; count: number; hour: number };
  /** A pardon passes with `half` per cent of those at the moot behind it. */
  pardon: { half: number };
  /** Days with no food in winter before they beg at the green (`beg`) and before one is found
   * in the snow (`snow`). */
  beg: number;
  snow: number;
  /** What an outlaw's grown kin keep about whoever told the reeve. */
  told: string;
  /** The Lord law setting a teller's answer must keep (`loyal`). */
  teller: string;
}
