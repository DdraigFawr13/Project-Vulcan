// Famine (P8 Slice 6, V-383): content famine.json, see src/content/schemas-famine.ts for what each
// field means.
export interface FamineDef {
  after: number;
  hour: number;
  bare: number;
  hours: number;
  eases: number;
  weak: { work: number; heal: number; sick: number; most: number };
  dies: { from: number; percent: number };
  leaves: { from: number; every: number; percent: number; most: number };
  enough: number;
  ends: number;
  careful: readonly string[];
  memory: string;
  words: Readonly<Record<string, string>>;
}

export interface FamineDefs {
  famine: FamineDef;
}
