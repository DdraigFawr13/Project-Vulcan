// Raids and sieges' content (P8 Slice 5, V-381): content raids.json, see
// src/content/schemas-raid.ts for what each field means.

export interface RaidDef {
  party: { per: number; least: number; most: number; fifth: number };
  warlike: readonly string[];
  night: { hour: number; stay: number; found: number; carry: number; beasts: number };
  siege: {
    reach: number;
    askAfter: number;
    answerAfter: number;
    days: number;
    stay: number;
    leave: number;
    graze: { hour: number; chance: number; reach: number };
  };
  ask: {
    share: number;
    most: number;
    hungry: readonly string[];
    warlike: readonly string[];
    beasts: number;
  };
  fight: {
    strike: number;
    weapon: { hungry: string; warlike: string };
    rounds: number;
    reach: number;
    half: number;
  };
  bar: { years: number };
  plea: { favour: number };
  home: { days: number };
  words: Readonly<Record<string, string>>;
}

export interface RaidDefs {
  raids: RaidDef;
}
