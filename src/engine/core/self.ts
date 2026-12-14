// What the self system reads from content (self.json, P6.4, V-146, V-156).

export interface RoleDef {
  id: string;
  /** "the provider" */
  name: string;
  traits: Readonly<Record<string, number>>;
  memories: Readonly<Record<string, number>>;
  /** A point for each `skillStep` levels of the best of these skills. */
  skills?: readonly string[];
  beliefs?: Readonly<Record<string, number>>;
  newcomer?: number;
  refused?: number;
}

/** The turns of life an ambition is taken at (6U Slice 5, V-282 q1). */
export type LifeTurn = 'grown' | 'married' | 'child' | 'widowed' | 'old';

export type AmbitionKind =
  | 'master'
  | 'learn'
  | 'house'
  | 'marry'
  | 'child'
  | 'larder'
  | 'childWed'
  | 'elder'
  | 'title'
  | 'outlive'
  | 'tale'
  | 'lord';

export interface AmbitionDef {
  id: string;
  /** "to make a masterwork in {skill}" ({skill}, {their}, {about}) */
  text: string;
  kind: AmbitionKind;
  /** The turn of life it belongs to. */
  when: LifeTurn;
  /** Waits on others or on time, so it is never given up (only death or the one it needs ends it). */
  patient?: boolean;
  /** What was missing, for the line when it is given up ({skill}, {their}, {them}). */
  missing: string;
  /** How it was lost to another, for the clash line ({winner}, {about}, {them}). */
  lost?: string;
  skills?: readonly string[];
  from?: number;
  under?: number;
  to?: number;
  /** How close, on the Memories tab (6U Slice 8): {skill}, {best}, {to}, {larder}, {tale}. */
  near?: string;
}

/** A blow that ends ambitions in life (V-318 q3): the lines that strike (`events`, or turning
 * points of `turning` kinds), the ambition kinds struck, the days with no step closer an
 * ambition must have stood (`stale`), and what was missing ({their}, {them}). */
export interface BlowDef {
  id: string;
  events: readonly string[];
  turning?: readonly string[];
  kinds: readonly AmbitionDef['kind'][];
  stale: number;
  missing: string;
}

export interface SelfDef {
  at: number;
  most: number;
  keep: number;
  skillStep: number;
  hour: number;
  roles: readonly RoleDef[];
  ambition: {
    checkDays: number;
    chance: number;
    every: number;
    memory: string;
    /** Given up after this many days with no step closer, with memory `gaveUp` (V-282 q2). */
    giveUpDays: number;
    /** Days after one ends before another is taken (V-282 q3). */
    waitDays: number;
    gaveUp: string;
    /** The loser's memory in a clash, and both rivals' (V-282 q4). */
    lost: string;
    rival: string;
    /** Losses to the same person that end the elder's seat. */
    losses: number;
    /** Days of food in the store that make a full larder. */
    larder: number;
    /** Others holding a tale about them that make them remembered. */
    tale: number;
    /** Days after a holder left or died unburied before the ambition is closed quietly. */
    goneDays: number;
  };
  /** The words a turn of life puts before "wants" ("Now wed, "). */
  turns: Readonly<Record<LifeTurn, string>>;
  /** What was missing when the one an ambition needed is gone ("{about} is gone"). */
  gone: string;
  /** How an ambition was taken (6U Slice 8): by turn, `later` by chance, `arrival`. */
  taken: Readonly<Record<LifeTurn | 'later' | 'arrival', string>>;
  ambitions: readonly AmbitionDef[];
  /** Hard years and the lord's demands (V-318 q3). */
  blows: readonly BlowDef[];
  /** A rival gets there first (V-318 q3): the kinds it can happen to (skill ambitions: a wedding
   * or the title is settled by `lines.ts`), who counts as one (`memories` about the winner), and
   * how it was lost ({winner}, {them}). */
  rivals: { kinds: readonly AmbitionDef['kind'][]; memories: readonly string[]; why: string };
}

export interface SelfDefs {
  self: SelfDef;
}
