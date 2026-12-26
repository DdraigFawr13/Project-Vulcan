// Magic in the fight (P8 Slice 8, V-443): the types of content fight.json `magic`; what each dial
// means is said in src/content/schemas-magic.ts.
export type FightSpellDoes = 'burn' | 'slip' | 'hold' | 'gust' | 'staunch' | 'falter';

export interface FightSpellDef {
  does: FightSpellDoes;
  chance?: number;
  foes?: number;
  weapon?: string;
  meddles?: boolean;
}

export interface FightMagicDef {
  spells: Readonly<Record<string, FightSpellDef>>;
  lone: number;
  foes: Readonly<Record<string, { fire?: 'runs' | 'falls'; not?: readonly string[] }>>;
  reach: Readonly<Record<string, string>>;
  spark: number;
  beside: string;
  split: { days: number; least: number };
  words: Readonly<Record<string, string>>;
}
