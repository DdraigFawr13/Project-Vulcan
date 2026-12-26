// What the laws read from content (laws.json, P4.8, V-091).

export interface Hours {
  from: number;
  to: number;
}

/** How a keeper of a Hearths setting tends (laws.json `hearth`). */
export interface HearthRule {
  top: number;
  topBelow: number;
  /** Degrees added to the hearth line under which a fire is lit or fed. */
  below: number;
  bank: boolean;
}

/** One setting of a law: its hours (none for the custom), what it asks and what leans on it. */
export interface LawSettingDef {
  id: string;
  name: string;
  /** "the long days", for lines. */
  days: string;
  /** How a refusal or a faction line names the setting where `days` reads wrong after "refuses"
   * or "against" ("the watch on strange folk", V-391); the Laws sheet's `say` keeps `days`. */
  against?: string;
  /** P6.5: what the setting does, for the Laws sheet. */
  about?: string;
  ask: number;
  /** 6C Lord law (V-222): the per cent of the lord's share carried to the tithe barn; `unset` for
   * the setting before the lord comes, which no lever picks and no faction asks for. */
  tithe?: number;
  unset?: boolean;
  /** A shorter name for the setting's button (6D Slice 4). */
  short?: string;
  hours?: Hours;
  /** Hours in winter, and how winter leans on it: for a law of hours. */
  winter?: Hours;
  winterLean?: number;
  /** P6.5 Rations: the share (per cent) of a full day's food a keeper eats, the memory of each
   * day it bites, and how a store that lasts to the harvest, or falls short, leans on it. */
  share?: number;
  kept?: string;
  /** Needs the setting is known to leave low, not held against it (hunger under rations). */
  expects?: readonly string[];
  store?: { lasts: number; short: number };
  /** P6.5 Sickness: the catching-sick lie in the sick-house (`house`) or leave the valley. */
  sick?: 'house' | 'away';
  /** 6B Hearths (P6.10): a keeper's tending numbers; none is the custom (`fire.tend`). */
  hearth?: HearthRule;
  /** For the Strangers law (P5.9): the reason kinds a split band lets in. */
  lets?: readonly string[];
  /** The memory a refusal leaves on those who see it, and the one a grumbler keeps. */
  saw?: string;
  grumbled?: string;
  traits: Readonly<Record<string, number>>;
  memories: Readonly<Record<string, number>>;
  /** P6.4: how each role and life ambition leans on it. */
  roles?: Readonly<Record<string, number>>;
  ambitions?: Readonly<Record<string, number>>;
  /** P6.6: what it costs the colony's standing each `standing.harsh.every` days in hard times,
   * and the names a faction against it takes. */
  harsh?: number;
  faction?: readonly string[];
  /** P6.7: the beliefs (tales.json) that carry a grievance against it into acts, and what a
   * Punishment setting does to someone caught. */
  beliefs?: readonly string[];
  punish?: string;
  /** P8 Slice 3 (V-378): the Militia law: who keeps arms (engine defence `inMilitia`). */
  militia?: 'willing' | 'able';
  /** P8 Slice 5 (V-381 q2): the Tribute law: what the elder answers raiders' ask with. */
  tribute?: 'pay' | 'haggle' | 'refuse';
  /** 6B faith (P6.8): the values it serves (+1) or harms (−1), leaned on by a faith's followers. */
  values?: Readonly<Record<string, number>>;
  /** 6E Slice 4 (Strange ways): the lean by the person's people's attitude to magic. */
  magic?: Readonly<Record<string, number>>;
  /** 6F Slice 4 (the land law): the works on the land it allows, and each faith's lean on it. */
  works?: readonly string[];
  faiths?: Readonly<Record<string, number>>;
  /** 6E Slice 7 (V-327 q1): each faith's words for its lean, after the creed's name. */
  faithSay?: Readonly<Record<string, string>>;
  /** 6E Slice 7: what the dead law's setting does with the dead. */
  rite?: 'bury' | 'burn' | 'cairn';
  /** 6B Feasts: the feast days a year kept beyond the harvest home. */
  feasts?: number;
  /** 6B Apprentices (P6.13): every master takes one (`all`), by choice, or none. */
  apprentices?: 'all' | 'choice' | 'none';
  /** 6C New Ways (V-218): puzzles and luck for keepers, hours a work hint, 1 in `mishap` work
   * hints going wrong, 1 working minute in `trying` spent trying (0 none). */
  ways?: { start: boolean; luck: boolean; work: number; mishap: number; trying: number };
}

export interface LawDef {
  id: string;
  name: string;
  law: string;
  start: string;
  /** 6F Slice 4 (V-291): the custom by the founders' people (setting id to cultures; the rest
   * start at `start`), answered at every setting; `own` leans each to their people's custom. */
  customs?: Readonly<Record<string, readonly string[]>>;
  own?: number;
  /** Answered only when a case splits the band (the Strangers law, P5.9), not when set. */
  split?: boolean;
  /** P6.5: each answer as the Laws sheet words it ("{name} keeps {days}."). */
  say?: { obeys: string; grumbles: string; refuses: string };
  /** P6.5: a line the Laws sheet adds after what the setting does. */
  note?: string;
  settings: readonly LawSettingDef[];
}

export interface LawsDef {
  answer: {
    start: number;
    obey: number;
    grumble: number;
    moodPer: number;
    low: number;
    needs: readonly string[];
    settle: number;
    every: number;
  };
  words: {
    obeys: string;
    grumbles: string;
    refuses: string;
    store: string;
    /** 6E Slice 4: a people's attitude to magic in a reason ("of a people wary of magic"). */
    magic?: Readonly<Record<string, string>>;
    /** 6E Slice 8 (V-329 q2): the dead law's row on the Laws sheet. */
    dead: Readonly<
      Record<
        'faiths' | 'noFaith' | 'faith' | 'for' | 'against' | 'none' | 'year' | 'tally' | 'each',
        string
      >
    >;
    /** P8 Slice 3 (V-378): the Militia law's "When the bell rings" block. */
    bell: Readonly<
      Record<'head' | 'goes' | 'home' | 'holds' | 'next' | 'near' | 'none' | 'child', string>
    >;
  };
  laws: readonly LawDef[];
}

export interface LawDefs {
  laws: LawsDef;
}
