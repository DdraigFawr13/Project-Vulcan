// The asks file's shape as the engine reads it (content asks.json, 6C Slice 3, V-225).

/** What an ask wants: a tool kind the smith makes (at least `quality`) or goods of an item kind
 * or good (several joined by `|`); `count` of them, or `share` in 100 of what the store holds, or
 * the share but never under the count, named in `what` as `{count}` (V-430). */
export interface GoodAskDef {
  what: string;
  tool?: string;
  good?: string;
  count?: number;
  share?: number;
  quality?: string;
}

/** One lord's ask, by his temper, due by his next visit or by midwinter. */
export interface LordAskDef extends GoodAskDef {
  temper: string;
  due: 'visit' | 'midwinter';
}

/** What a village asks for because of its `record` (a strangers.json kind), its site `kinds`, the
 * season (`months`) or what the valley is known for (`leans`, a want by lean kind). */
export interface VillageAskDef extends Partial<GoodAskDef> {
  id: string;
  record?: string;
  kinds?: readonly string[];
  months?: readonly number[];
  leans?: Readonly<Record<string, GoodAskDef>>;
  words?: string;
  /** A real need: refused, its trouble comes to the gate. */
  need?: boolean;
  /** Anyone can gather it; else the valley must hold some or have the workplace `at`. */
  raw?: boolean;
  at?: string;
  /** Its short name in what is told of it afterwards (else `what`). */
  said?: string;
  /** The words of half of it, when "half of" and `what` would not do. */
  halved?: string;
}

/** Help a village sends back in need: what it had `heard`, and the goods. */
export interface HelpDef {
  heard: string;
  what: string;
  kind: string;
  count: number;
}

export interface AsksDef {
  from: number;
  midwinter: { month: number; day: number };
  /** Minutes in 100 a grumbler at the Lord law takes over the lord's ask. */
  grumble: number;
  /** Days between further tries at an ask's tool once `count` + 1 fell short. */
  retry: number;
  lord: { double: readonly string[]; asks: readonly LordAskDef[] };
  /** A neighbouring village's regard, from `start`: what done, half given, passed and late asks move it by;
   * a village's ask is due in `days`; `comes` names who comes for it; `words` say why it moved. */
  regard: {
    start: number;
    done: number;
    half: number;
    passed: number;
    late: number;
    days: number;
    comes: string;
    words: Readonly<Record<'done' | 'half' | 'passed' | 'late', string>>;
  };
  /** When villages ask, and how often (schemas-asks.ts says each number). */
  calls: Readonly<Record<'yearly' | 'gap' | 'again' | 'most' | 'record' | 'fetch', number>>;
  /** What villages ask for, and because of what. */
  village: readonly VillageAskDef[];
  /** The second visit after a village's ask is settled. */
  visit: {
    days: readonly number[];
    cold: number;
    raid: number;
    raided: string;
    food: HelpDef & { days: number };
    sick: HelpDef;
  };
  /** The gift a village sends back for an ask done, by its kind (`else` for any other). */
  gifts: Readonly<Record<string, { kind: string; count: number }>>;
  /** The shrine's yearly ask by its faith's first sacred tag, and the faithful's memories. */
  shrine: {
    done: string;
    half: string;
    passed: string;
    asks: Readonly<Record<string, GoodAskDef>>;
  };
  /** A turned-away stranger's ask to stay a season (`feud` its words for one fleeing a feud), open
   * `answer` days; those who spoke against them gain `against`. */
  guests: { what: string; feud: string; answer: number; against: string };
  /** Wandering masters (6C Slice 7, V-236): who may come, when and how often, and what they ask. */
  masters: MastersDef;
  /** A dream `days` unfulfilled asks to be backed, open `answer` days; the goods it wants for a
   * house or by its skill (`{name}` the dreamer); the dreamer's memories. */
  dreams: {
    days: number;
    answer: number;
    backed: string;
    unbacked: string;
    late: string;
    house: GoodAskDef;
    skills: Readonly<Record<string, GoodAskDef>>;
  };
}

/** One kind of master: the noun, the skill and the ways of it they may know; the scholar (`book`)
 * takes another kind's skill and ways and brings a book. */
export interface MasterTradeDef {
  noun: string;
  skill?: string;
  ways?: readonly string[];
  book?: boolean;
}

export interface MastersDef {
  from: number;
  months: readonly number[];
  odds: number;
  fame: number;
  answer: number;
  level: readonly number[];
  reach: number;
  far: number;
  what: string;
  words: Readonly<
    Record<'seat' | 'road' | 'carrying' | 'book' | 'shelf' | 'kept' | 'taught' | 'nobody', string>
  >;
  trades: readonly MasterTradeDef[];
}

export interface AsksDefs {
  asks: AsksDef;
}
