// What the gift reads from content (gift.json, tiers.json, awakenings.json and the races' weights;
// P7 Slice 1, V-320, V-325). What each dial does: docs/THE_GIFT.md and src/engine/gift/MODULE.md.

export interface GiftDef {
  /** Tiles from a surface aura spot within which a child born there is "near" (q1). */
  near: number;
  /** Near a spot: the odds of `raised` or stronger times `times`; `school` per cent the spot's. */
  spot: { times: number; school: number };
  /** A parent of `raised` or stronger: the odds times `times`; `school` per cent their school. */
  parent: { times: number; school: number };
  /** The first tier the raises and the lines speak of ("Gifted or stronger"). */
  raised: string;
  /** Tiers never rolled, whatever the weights say. */
  never: readonly string[];
  /** Never more than `most` in `of` rolled `raised` or stronger, whatever raises the odds. */
  cap: { most: number; of: number };
  /** Knacks: from tier `from`, about one per `perHours` hours at a linked job; a knack doubles
   * `minutes` minutes of that work, and in a `made` trade the next piece is a step finer. */
  knack: { from: string; perHours: number; minutes: number; made: readonly string[] };
  /** The awakening (awakenings.json id) long study at the schoolroom can bring. */
  study: { awakening: string };
  /** The jobs linked to each school (q3's knacks). */
  jobs: Readonly<Record<string, readonly string[]>>;
  /** Each aura site's name in a line. */
  sites: Readonly<Record<string, string>>;
  words: Readonly<Record<string, string>>;
  /** Learning (Slice 2, V-330): `hours` hours beside a teacher (both awake, within `reach` tiles)
   * make a season of lessons and the next spell; the great spells in `never` are not
   * taught (P8 Slice 8: reached for only in a losing fight); a valley teacher takes a pupil daily at `bondHour`. */
  learn: { hours: number; reach: number; never: readonly string[]; bondHour: number } & {
    /** Days of reading their school's book that give the next spell (part 2). */
    bookDays: number;
  };
  /** Signs (q4): one in `perHours` hours awake, `upset.times` as likely under mood `upset.below`,
   * `work` times at work of their school; the words by school (`{name}`). */
  signs: {
    perHours: number;
    upset: { below: number; times: number };
    work: number;
    words: Readonly<Record<string, readonly string[]>>;
  };
  /** The outburst (q5): `chance` per cent at each great strain (events by kind), once a life;
   * what each school does to things within `near` tiles (`stores` stacks of `burns`, `rows`
   * rows), the `dread` memory, and the words. */
  outburst: {
    chance: number;
    near: number;
    stores: number;
    rows: number;
    grief: readonly string[];
    fear: readonly string[];
    rage: readonly string[];
    burns: readonly string[];
    dread: string;
    schools: Readonly<Record<string, { does: string; words: string }>>;
    why: Readonly<Record<string, string>>;
  };
  /** The hedge-witch (q1, defaults): from year `from`, on a `months` month's first day, `odds` in
   * 100 while a reason holds; `strong` per cent strong, else gifted; her healing skill, level and
   * potential `reach`. */
  witch: {
    noun: string;
    from: number;
    months: readonly number[];
    odds: number;
    strong: number;
    skill: string;
    level: readonly number[];
    reach: number;
  };
  /** The gift on screen (Slice 5, V-338): the person sheet's section, the Laws page's list of
   * the Gifted the valley knows of, and which tales make a gift known (`tales`) and which ledger
   * lines carry the school mark (`marked`). Words only; nothing here changes the world. */
  sheet: GiftSheetWords;
  /** Spells at work (Slice 3, V-332): a cast costs `rest` of the 10,000 rest, an overcast `over`
   * times it; a frost is a house tile at `frost` degrees or under, a hard one at `hard` (pushes an
   * overcast); warm a room is cast in the `nights` hours; what each spell does (`does`) and at
   * which `jobs`, for how many `minutes`. */
  cast: {
    rest: number;
    over: number;
    /** The burnt-out (part 2): each overcast, `burn` in 100 gives memory `toll` (the path's feed);
     * a spent gift leaves memory `gone` for life. */
    burn: number;
    toll: string;
    gone: string;
    /** The burnt-out path's id (V-373). */
    path: string;
    frost: number;
    hard: number;
    nights: readonly number[];
    /** The work of the gift (part 3): the Work sheet's job `id`; `sit` minutes beside the sick or
     * hurt; a house warmed from hour `warmFrom` in a frost. */
    job: { id: string; sit: number; warmFrom: number };
    spells: Readonly<Record<string, { does: string; jobs?: readonly string[]; minutes?: number }>>;
    /** Everyday spells (P8 Slice 1, V-375): cast within `near` tiles; keep it fresh leaves `fresh`
     * per cent of the loss; settle a quarrel leaves those who saw it `meddle`, and eases no
     * memory in `not`. */
    daily: { near: number; fresh: number; meddle: string; not: readonly string[] };
    words: Readonly<Record<string, string>>;
  };
  /** Magic seen (Slice 4, V-334): the Strange ways law (`law`, its `watch` and `drive` settings);
   * how each people's `magic` view (cultures.json) takes a spell or sign seen (`views`: fear,
   * leave, well, revere), twice as strong for the `devout` trait, at most `most`, feared from
   * `fear`; the memory each view leaves the one who saw (`memories`, leaning the law); a grown
   * Gifted's grace (`graceYears`) after coming of age; a second spell seen under Watch within
   * `again` days casts out (`act`); the moot's words (`heard`) and the line's (`words`). */
  seen: {
    law: string;
    /** The memory the grown kin of one a spell helped hold of the caster (Slice 4's hunt turns). */
    healedKin: string;
    watch: string;
    drive: string;
    views: Readonly<Record<string, 'fear' | 'leave' | 'well' | 'revere'>>;
    /** Part 3: tales of a claimed gift (the false Gifted's tricks), counted beside `sheet.tales`
     * for what people make of one and whom the hunt marks. */
    claims: readonly string[];
    devout: string;
    most: number;
    fear: number;
    memories: Readonly<Record<string, string>>;
    graceYears: number;
    again: number;
    act: string;
    heard: { warn: string; again: string; drive: string };
    words: Readonly<Record<string, string>>;
  };
}

type Words = Readonly<Record<string, string>>;

/** The gift section's words (gift.json `sheet`); see GiftDef `sheet`. */
export interface GiftSheetWords {
  tags: { secret: string; known: string };
  tier: Words;
  bands: Words;
  power: string;
  faint: string;
  came: Words;
  untaught: string;
  taught: string;
  spells: string;
  rest: string;
  lesson: string;
  cast: string;
  over: string;
  never: string;
  secret: string;
  unsaid: string;
  secretNote: string;
  known: string;
  heard: string;
  child: string;
  burnt: string;
  stages: Words;
  gone: string;
  tales: readonly string[];
  marked: readonly string[];
  list: string;
  listRow: string;
  listNote: string;
  listNone: string;
  /** Slice 4 (V-334): how many hold each view, moot namings, the Drive out grace, the Rest row's
   * word on a day of casting, and the Gift's words for each Strange ways setting. */
  views: Words;
  named: string;
  grace: string;
  restSpells: string;
  ways: Words;
}

export interface TierDef {
  id: string;
  minPower: number;
  maxPower: number;
  /** Casts a day in all (Slice 3). */
  caps?: { maxUsesPerDay: number };
}

export interface AwakeningDef {
  id: string;
  afterDays: number;
  monthlyChance: number;
  maxFromTier: string;
}

export interface GiftDefs {
  gift: GiftDef;
  tiers: readonly TierDef[];
  awakenings: readonly AwakeningDef[];
}
