// Dragons (P8 Slice 9, V-439): content dragon.json, see src/content/schemas-dragon.ts for what each
// field means; and the parts of the Story Generator's own dragons.json the engine reads.

/** How a dragon of one temper behaves: what it `takes` when nobody pays, how many beasts, the odds
 * in 100 that it burns an empty roof, and the days it stays away after each answer. */
export interface DragonWayDef {
  takes: 'food' | 'beasts';
  beasts: number;
  roof: number;
  paid: number;
  unpaid: number;
  hurt: number;
}

export interface DragonDef {
  first: { year: number; month: string; day: number };
  hours: { from: number; to: number };
  land: { near: number; far: number; wide: number };
  fly: number;
  stay: number;
  carry: number;
  meet: number;
  ways: Readonly<Record<string, DragonWayDef>>;
  perBeast: number;
  vary: number;
  fine: readonly string[];
  unwilling: readonly string[];
  bounty: {
    item: string;
    count: number;
    wait: number;
    noun: string;
    skill: string;
    level: readonly number[];
    reach: number;
    tool: { kind: string; material: string; quality: string };
  };
  fight: {
    weapon: string;
    strike: number;
    counts: number;
    tough: number;
    hide: number;
    kills: number;
    near: number;
  };
  hoard: readonly { item: string; count: number }[];
  memories: { seen: string; gave: string; slain: string };
  told: { paid: string; paidTwice: string; raided: string; nothing: string };
  words: Readonly<Record<string, string>>;
}

/** The world's own dragons (dragons.json): their creature, the share a tribute is, and by temper
 * how likely a gift is taken (0 to 1) and the years it wakes for between sleeps. */
export interface WorldDragonsDef {
  creatureId: string;
  tributeShare: number;
  tempers: readonly {
    id: string;
    courtAccept: number;
    sleep?: readonly number[];
    wake?: readonly number[];
  }[];
}

export interface DragonDefs {
  dragon: DragonDef;
  dragons: WorldDragonsDef;
}
