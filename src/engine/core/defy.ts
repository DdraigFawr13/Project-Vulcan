// What the defiance system reads from content (defy.json, P6.7, V-160).
import type { OutlawDef } from './outlaw.ts';

export interface DefyStep {
  id: string;
  /** "works slowly" */
  name: string;
  /** A step that is a law answer (`grumbles`, `refuses`) rather than an act. */
  answer?: string;
  /** Points short of keeping the law an act needs, moved by `traits`. */
  bar?: number;
  /** Days on the step below first, in place of the ladder's `hold`. */
  hold?: number;
  traits?: Readonly<Record<string, number>>;
}

export interface DefyDef {
  hour: number;
  /** The belief strength an act needs (2: Thinks). */
  belief: number;
  hold: number;
  cool: number;
  steps: readonly DefyStep[];
  /** One work minute in `every` idled. */
  slow: { every: number };
  take: { count: number; every: number };
  /** 6E Slice 7: the grave-robber digs at `hour`; the goods are a stash of `item`. */
  rob: { hour: number; item: string };
  brawl: {
    every: number;
    reach: number;
    doing: readonly string[];
    deep: number;
    kinds: readonly string[];
    parts: readonly string[];
    what: string;
  };
  /** 6E Slice 2 (V-256 q3, q2, q5): `unhurt` per cent a side of a brawl takes no wound; the
   * lighter wound wins; the memories of the beaten (`cowed`), a watcher (`saw`; twice about the
   * same winner, cowed), the one cut deep (`deep`) and the kin of one who died of it (`killed`). */
  /** `shamed`: the beaten one, already cowed by the same winner, holds it for life (6E balance). */
  blows: {
    unhurt: number;
    cowed: string;
    saw: string;
    deep: string;
    killed: string;
    shamed: string;
  };
  leave: { misery: number; mood: number; household: boolean; every: number };
  /** Hard times without a law (6A review P2): the memory and the belief that let someone take
   * from a store that will not last, at any Rations setting. */
  starving: { memory: string; belief: string };
  memories: Readonly<Record<string, string>>;
  /** The sentences a Punishment setting's `punish` names (defy.json `punish`). */
  punish: Readonly<Record<string, SentenceDef>>;
  standing: { by: number; days: number; text: string };
  /** Outlaws in the woods (6E Slice 3, engine outlaw). */
  outlaw: OutlawDef;
  /** The hearing at the moot (6E Slice 2, V-256): carriers a line names, the fine, and each
   * crime's words by act (`took`, `hid`, `brawled`). */
  hear: {
    named: number;
    fine: { times: number; brawl: number; tool: number };
    did: Readonly<Record<string, string>>;
    /** The killing law (V-256 q4, q7): its id and the acts it hears; the blood price owed the
     * dead one's kin; the per cent of the moot who must keep the gallows, else cast out and the
     * valley's standing `refused`. */
    killing: {
      law: string;
      acts: readonly string[];
      price: number;
      half: number;
      refused: { by: number; days: number; text: string };
      /** V-370 q3: a sentence carried out (a blood price paid in full) on the one who killed:
       * the dead one's grown kin drop `blows.killed` about them and keep this memory instead. */
      aside: string;
    };
  };
}

/** A sentence: its words, and the next `day` worked to bedtime or sat on the `green`, a `memory`
 * the sentenced keep, or `leave` (sent out of the valley). */
export interface SentenceDef {
  text: string;
  day?: 'work' | 'green';
  memory?: string;
  leave?: boolean;
  /** 6E Slice 2: goods to the wronged (`hear.fine`). */
  fine?: boolean;
  /** 6E Slice 2: hanged on the green (the killing law's gallows). */
  hang?: boolean;
  /** 6E Slice 2: what the dead one's kin keep about a killer who could not pay the blood price. */
  debt?: string;
  /** 6E Slice 2: a light wound at the moot. */
  flog?: { part: string; kind: string; what: string };
  /** 6E Slice 2: a mark for life (table `branded`). */
  brand?: boolean;
  /** 6E Slice 2: what the punished keep about who caught them, and about each carrier. */
  grudge?: string;
  carried?: string;
  /** 6E Slice 2: what their grown kin keep about who caught them. */
  kin?: string;
}

export interface DefyDefs {
  defy: DefyDef;
}
