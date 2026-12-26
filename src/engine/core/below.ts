// What comes up from below (P8 Slice 7, V-434): content below.json, see
// src/content/schemas-below.ts for what each field means.
export interface CaveBeastDef {
  id: string;
  from: number;
  flood?: boolean;
  count: readonly number[];
  one: string;
  the: string;
  many: string;
  climbs: boolean;
  weapon: string;
  strike: number;
  counts: number;
  tough: number;
  takes: { beasts: number; food: number };
  gives: readonly { item: string; count: number }[];
  sign: string;
}

export interface BelowDef {
  least: number;
  /** A cave this big on the deepest level is the old dark, and wakes the dead (V-434 q4). */
  old: number;
  hungry: number;
  back: number;
  deep: number;
  ladder: number;
  night: { hour: number; stay: number; reach: number };
  meet: number;
  wall: { item: string; count: number; minutes: number; kind: string };
  post: { near: number };
  beasts: readonly CaveBeastDef[];
  row: { name: string; settings: readonly { id: string; name: string }[]; about: string };
  words: Readonly<Record<string, string>>;
}

export interface BelowDefs {
  below: BelowDef;
}
