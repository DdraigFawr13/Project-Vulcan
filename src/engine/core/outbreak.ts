// Outbreaks (P8 Slice 6, V-383): content outbreak.json, see src/content/schemas-outbreak.ts for what
// each field means.
export interface OutbreakDef {
  drunk: number;
  fresh: number;
  warm: number;
  ills: { warm: string; cold: string };
  cart: number;
  catching: number;
  over: number;
  ends: number;
  memory: string;
  words: Readonly<Record<string, string>>;
}

export interface OutbreakDefs {
  outbreak: OutbreakDef;
}
