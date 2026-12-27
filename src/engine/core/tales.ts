// What the tales system reads from content (tales.json, P6.3, V-140, V-155, V-162).

export interface TaleDef {
  id: string;
  /** What the tale is called, for one no song is made of (P8 Slice 11). */
  title?: string;
  /** The ledger event type it copies. */
  event: string;
  /** The event's data must hold these values. */
  only?: Readonly<Record<string, string>>;
  /** Its words from mildest to worst, filled from the event's data. */
  levels: readonly string[];
  /** The level of what happened. */
  truth: number;
  /** The belief it forms at level `from` or worse. */
  belief: string;
  from: number;
  /** No one sees it (a blight, a pack at the edge): one awake person brings word of it. */
  word?: boolean;
  /** Made up (6E, the slanderer's lie): only the second actor, who made it up, holds it at first. */
  madeUp?: boolean;
  /** Title templates for a song made of it (tales `titles.ts`): one is chosen by the seed. */
  song?: readonly string[];
  /** The byname each level gives the one it is about ("" for none). */
  bynames?: readonly string[];
  /** Big enough for a board on the hall wall (P8 Slice 11): its weight, and how the one it shows
   * feels when it is told at a gathering, where their byname doesn't say. */
  wall?: { weight: number; feel?: 'proud' | 'stung' };
  /** For each level, the words a second or third holder gets while the byname is a living
   * person's (one living holder a word, V-207). */
  spares?: readonly (readonly string[])[];
}

export interface BeliefDef {
  id: string;
  about: 'person' | 'place' | 'law' | 'colony';
  text: string;
}

/** A kind of mark: its name ("{name}'s grave"), the feeling it gives those who pass (kin only
 * when `kin`), the grief it gives kin (the gibbet), and the days it stands (0 for good). */
export interface MarkKindDef {
  name: string;
  feel?: string;
  kin?: boolean;
  grief?: string;
  lasts: number;
}

/** The hall wall (P8 Slice 11, V-449): at a season's last day, at `hour`, the weightiest big tale
 * of the last `within` days held by over `share` per cent of the grown-ups is begun, one a season;
 * whoever of them has most `skill` carves it over `evenings` free evenings. A new hall takes the
 * `carry` most told. Each `perBeauty` boards make the hall a point more beautiful. */
export interface WallDef {
  hour: number;
  within: number;
  share: number;
  skill: string;
  evenings: number;
  carry: number;
  perBeauty: number;
  /** The memories of the one a board shows when it is told at a moot or feast. */
  proud: string;
  stung: string;
  words: Readonly<Record<'moot' | 'feast' | 'over' | 'more' | 'left', string>>;
}

export interface MarksDef {
  wall: WallDef;
  near: number;
  season: number;
  /** The memory a kin who finds a grave robbed holds for life (about the robber, if seen). */
  robbed: string;
  /** Also held for life when the robber was seen (an avenger's wrong, 6E balance). */
  robbedBy: string;
  gibbet: { hangs: number; stands: number; slow: number };
  /** 6E Slice 8: the stocks come down `stands` days after they were last used. */
  stocks: { stands: number };
  /** 6E Slice 8: each mark's tile page by frame name: its title, what it is and what it does. */
  page: Readonly<Record<string, readonly string[]>>;
  stone: {
    item: string;
    count: number;
    share: number;
    day: number;
    hour: number;
    skip: readonly string[];
  };
  kinds: Readonly<Record<string, MarkKindDef>>;
}

export interface TalesDef {
  pass: {
    meal: number;
    leisure: number;
    work: number;
    hearth: number;
    tavern: number;
    perDay: number;
  };
  places: { meal: string; leisure: string; work: string; hearth: string; tavern: string };
  bend: { chance: number; traits: Readonly<Record<string, number>>; softer: number };
  beliefFadeDays: number;
  forgetDays: number;
  /** 6E Slice 7 (V-327): marks on the land (engine marks). */
  marks: MarksDef;
  strength: readonly string[];
  /** Ordinal words for the colony's years in song titles ("First", "Second"). */
  ordinals: readonly string[];
  evening: { mend: number };
  byname: { share: number; told: number; proud: readonly string[] };
  beliefs: readonly BeliefDef[];
  tales: readonly TaleDef[];
}

export interface TalesDefs {
  tales: TalesDef;
}
