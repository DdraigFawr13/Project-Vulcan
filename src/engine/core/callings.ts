// What the callings system reads from content (callings.json, 6B Bundle 6, P6.13, V-175, V-189
// q8 and q9): rare roles with a high bar, at most one holder each, and the push each gives.

/** The kinds of test a calling's bar is made of (engine calling `bar.ts` measures each). */
export type CallingTestKind =
  | 'trait'
  | 'trusted'
  | 'friends'
  | 'tales'
  | 'lines'
  | 'attribute'
  | 'ambition'
  | 'skill'
  | 'memory'
  | 'role'
  | 'either'
  // 6E (dark paths): a tavern pouring ale; days in low spirits (defy `misery`); takes from the
  // store nobody caught (the dark system's tally); a friend holds a calling that cools (the
  // peacemaker).
  | 'tavern'
  // P7 Slice 3 (the burnt-out): teaches a pupil in the gift now (a live gift `giftbond`).
  | 'pupil'
  | 'misery'
  | 'unseen'
  | 'befriended'
  // Among the `top` who have told the most tales (the callings' `tale.told` tally).
  | 'talker'
  // 6E Slice 2: a lean season (colony `hardTimes`); `from` others sick of an illness (`kin`: their
  // spouse, parent or child).
  | 'lean'
  | 'sick'
  // 6E Slice 2: `from` grown-ups hold a fresh memory `id` about them (the bully: `cowed`).
  | 'feared'
  // 6E Slice 4: lives in a built hermit's cell (engine cell); the word's {n} is where. Part B: a
  // held memory at weight `from` or more (`scar`); `from` followers (`followers`); their people's
  // magic `id` (`magic`); a strange misfortune within `from` days (`misfortune`).
  | 'cell'
  | 'scar'
  | 'followers'
  | 'magic'
  | 'misfortune'
  // 6U Slice 5: the most hours on long walks over the last year, `times` the next walker's and
  // `from` at least (`walked`, the wanderer); walks a dark path now (`path`, `not` for none).
  | 'walked'
  | 'path'
  | 'graves'
  | 'owns'
  // P7 Slice 4: holds a tale of a living Gifted's spell or sign (gift.json `sheet.tales`) told in
  // `from` days (`kin`: their own gift seen); the Strange ways law (`id`) at setting `event`.
  // Part 3: born with a gift (`gifted`); `from` living others have cast a spell (`casters`).
  | 'giftseen'
  | 'law'
  | 'gifted'
  | 'casters'
  | 'taught' // P7 Slice 6 (calling `gifted.ts`), the next three too
  | 'station'
  | 'kindness'
  | 'pedlar';

/** One test of a bar. `trait`: holds one of `any` and none of `none`; `trusted`: among the `top`
 * most trusted grown-ups; `friends`: friends (colony `talkersOf`: told or heard a tale lately) with `share` per cent of the other living;
 * `tales`: holds `from` tales; `lines`: has been actor `actor` of `from` `event` lines; `attribute`:
 * `attr` at `from`; `ambition`: ambition `id` fulfilled, its skill at `from` if given; `skill`: the best of `skills` at `from`;
 * `memory`: holds memory `id`; `role`: holds role `id`; `either`: passes when one of `or` passes.
 * `word` says it in the line ({n} the measure, {of} out of, {skill}). */
export interface CallingTest {
  test: CallingTestKind;
  word: string;
  any?: readonly string[];
  none?: readonly string[];
  top?: number;
  share?: number;
  from?: number;
  event?: string;
  actor?: number;
  attr?: string;
  id?: string;
  skills?: readonly string[];
  or?: readonly CallingTest[];
  /** 6E: a `memory` test passes only for one about a spouse, parent or child. */
  kin?: boolean;
  /** 6E: a `memory` test passes only while the memory is fresh (it still moves mood); with `from`,
   * only at that weight or more (6E Slice 2: a hunger never forgotten). */
  fresh?: boolean;
  /** 6E: passes when the test fails (a memory not held). */
  not?: boolean;
  /** 6E: the history or the means of a dark path's opening: luck and the nudge never waive it. */
  must?: boolean;
  /** 6U Slice 5, `lines`: more events counted with `event` (the healer's dressings, herbs and
   * stitches); only those within the last `within` days; `from` lowered to `easier.from` while
   * the valley is known for lean `easier.lean` (the hunter in a valley known for game). */
  events?: readonly string[];
  within?: number;
  easier?: { lean: string; from: number };
  /** 6U Slice 5, `walked`: how many times the next walker's hours. */
  times?: number;
  /** `walked`: only hours on ground this many metres above the green count (V-318 q3). */
  rise?: number;
}

/** What a dark path's stage changes in what its holder does, read where it bites (engine
 * entity `dark.ts`): the tavern's evening, cups and brawls, and defy's taking. Later stages
 * hold the earlier ones' acts unless they set their own. */
export interface DarkActs {
  /** Goes to the tavern every evening (engine inn). */
  go?: boolean;
  /** Cups more than tavern.json `evening.cups` tonight. */
  cups?: number;
  /** Per cent an evening they start a fight after a second cup, whatever their temper. */
  brawl?: number;
  /** Per cent each winter night they drank that they are found in the snow. */
  snow?: number;
  /** Takes from the store after eating, fed or not, once in `every` days, `count` at a time; with
   * `keep` (6E Slice 2, the miser) it is put by in a hoard (item state `hoard`), never eaten. */
  take?: { every: number; count: number; keep?: boolean };
  /** 6E Slice 2 (the quack): sells a sick grown-up a cure that does nothing, once in `every` days,
   * for `count` food (engine dark `cure.ts`). */
  cure?: { every: number; count: number };
  /** 6E Slice 2 (the avenger): per cent an hour in the dark that they kill the one the grudge is
   * against, found up, out of doors and unseen (engine dark `kill.ts`). */
  kill?: number;
  /** Per cent more that a tale they tell about the one they hold a grudge against grows worse
   * (engine tales). */
  bend?: number;
  /** Throws the dice at the tavern every evening they drink (engine inn), staking their own
   * `goods` (stash and clothes) or `tools` too; with nothing left to stake, a debt. */
  dice?: 'cups' | 'goods' | 'tools';
  /** Per cent that a loss at the dice ends in blows. */
  sore?: number;
  /** Keeps from the watch fire and the woods (engine herding). */
  shy?: boolean;
  /** 6E Slice 4 (the strange one): once in this many days, with someone by, names a hidden thing
   * that is true: another's secret dark path (engine dark `uncanny.ts`). */
  uncanny?: number;
  /** 6E Slice 4 part B (engine dark `prophet.ts`): makes a prophecy with a day; founds a cult. */
  prophesy?: boolean;
  cult?: boolean;
  /** 6E Slice 4 part B (engine dark `zealot.ts`): blames someone for a misfortune; accuses them
   * at the moot. */
  blame?: boolean;
  accuse?: boolean;
  /** 6E Slice 4 part B (engine dark `schemer.ts`): gives a gift once in this many days. */
  gift?: number;
  /** 6E Slice 7 (the grave-robber, engine defy `rob.ts`): opens a grave with goods in it by night,
   * once in `every` days. */
  rob?: { every: number };
  /** P7 Slice 3, the burnt-out (engine gift and needs): sleep rests them this per cent; power
   * falls `dim`; `fizzle` per cent of casts fail; `spent`, the gift is gone. */
  worn?: number;
  dim?: number;
  fizzle?: number;
  spent?: boolean;
  /** P7 Slice 4, the witch-hunter (engine dark `hunt.ts`): marks the Gifted whose spell or sign
   * they saw (else as the zealot); `test`s them, a scene a season (callings.json `dark.hunt`);
   * `track` per cent an hour in the dark, finds a cast-out Gifted camping nearby and kills them. */
  hunt?: boolean;
  test?: boolean;
  track?: number;
  /** Part 3, the false Gifted (engine dark `trick.ts`): once in `every` days a trick for a grown-up
   * (not kin), paid `count` food. */
  trick?: { every: number; count: number };
  /** P7 Slice 6, the bargain-witch (cunning `bargain.ts`): her cunning work; sells curses. */
  cunning?: { every: number; count: number };
  curse?: { every: number; count: number };
}

/** A turning point: a test (`bar.ts`) that, met with something new since the stage began,
 * steps them back one stage, or `end`s the path with `end`; with `odds`, only that many times in
 * 100 a day (the `paths` stream). */
export type DarkTurn = CallingTest & { end?: string; byname?: string; odds?: number };

/** One of a dark path's endings: its words, and a memory the holder keeps. */
export interface DarkEnd {
  text: string;
  memory?: string;
  /** The byname the valley gives them on this ending. */
  byname?: string;
  /** The memory about them that everyone holding it loses (6E Slice 4: the schemer's gifts). */
  breaks?: string;
}

/** What holding a calling does, read by the systems it pushes (engine entity `callings.ts`). */
export interface CallingPush {
  /** Days a friend's act step takes to cool (engine defy, for defy.json `cool`). */
  cool?: number;
  /** Belief steps a tale the holder tells feeds in the hearer (tales, for a heard tale's 1). */
  told?: number;
  /** Per cent of tales.json `forgetDays` that hearers keep a tale the holder told them. */
  keep?: number;
  /** Per cent practice pace for the holder's own apprentice (band `learn.ts`, for `apprentice`). */
  apprentice?: number;
  /** The holder's next piece in their trade is a named masterwork: the events that make a piece
   * and the skill each is of; `names` to call it by; its `quality` furniture score; `pieces`, the
   * words for a trade's piece when the line has no `what`. */
  masterwork?: {
    events: Readonly<Record<string, string>>;
    names: readonly string[];
    quality: string;
    pieces: Readonly<Record<string, string>>;
  };
  /** The holder sits the watch fire first (engine herding). */
  watch?: boolean;
  /** Others' `belief` fades in `by` per cent of tales.json `beliefFadeDays`. */
  fade?: { belief: string; by: number };
  /** 6U Slice 5, the hunter: game they kill lays `more` per cent meat and hide, and they leave
   * a herd under `spare` per cent of its first size alone (engine wild, herding). */
  hunt?: { more: number; spare: number; word: string };
  /** The healer: wounds they tended fester in this per cent of the chance (engine health). */
  tend?: number;
  /** The wanderer: their long walks go this per cent as far (engine pastime). */
  walk?: number;
  /** The troublemaker: a friend's act step takes this many days to cool, unless a calling that
   * cools it quicker is a friend's too (engine defy). */
  stir?: number;
}

/** One stage of a calling: the bar that opens it and its sign. Only the first is used now; 6E's
 * dark paths add later stages, turning points and endings to the same frame. */
export interface CallingStage {
  id: string;
  bar: readonly CallingTest[];
  sign: string;
  /** Dark paths: days on the stage before (else callings.json `dark.hold`). */
  hold?: number;
  /** Dark paths: what keeps them climbing, a fresh `memory` or an `event` line naming them at
   * `actor`, its words, and `lack`, the words for going without it `{n}` days. */
  feed?: { memory?: string; event?: string; actor?: number; word: string; lack?: string };
  acts?: DarkActs;
  /** Dark paths: where the sign may be seen (`tavern`, `home` or anywhere) and how others tell it. */
  /** `once`: each grown-up sees it at most once a round (the stage, or a prophet's prophecy). */
  seen?: { where: 'tavern' | 'home' | 'any'; text: string; once?: boolean };
  /** Dark paths: a memory (about them) a friend gets on reaching the stage, which may open the
   * path for the friend (the light-fingered teaching one). */
  teach?: string;
  /** Dark paths: on reaching the stage, a tale that never happened about the one they hold a
   * grudge against, one of these (`dark.lie`, the slanderer). */
  lies?: readonly string[];
  /** Dark paths: on reaching the stage, the byname the valley gives them. */
  byname?: string;
}

export interface CallingDef {
  id: string;
  /** `dark` for a dark path (6E, V-250); bright callings leave it out. */
  kind?: 'bright' | 'dark';
  /** "the peacemaker"; `titles` by trade skill for one held in a trade ("the master mason"). */
  name: string;
  titles?: Readonly<Record<string, string>>;
  stages: readonly CallingStage[];
  /** The index in the first stage's bar whose measure picks the best of those who pass. */
  best: number;
  push: CallingPush;
  /** 6U Slice 5: given up, with no line, once its holder walks a dark path (the troublemaker). */
  quits?: 'path';
  /** Dark paths: what steps them back or ends it, and the endings by id. Endings the engine
   * gives: `dry` (stepped back past the first stage), `caught`, `snow`, `rich`. */
  turns?: readonly DarkTurn[];
  ends?: Readonly<Record<string, DarkEnd>>;
  /** Dark paths: what the valley says once it knows ("a drunkard"). */
  known?: string;
  /** Days with no feed before a step back, for this path (P7 Slice 3; else `dark.starve`). */
  starve?: number;
  /** Dark paths (6E Slice 5): what could end it, for the person sheet (`{starve}`). */
  endsIf?: string;
}

/** The dark paths' frame (6E, V-250 to V-253). */
export interface DarkDef {
  /** 6E Slice 5: how a path began, by its opening's `how`, for the person sheet. */
  began: { history: string; luck: string; nudge: string };
  /** The paths the Strange ways law's page lists, by callings.json id. */
  strange: readonly string[];
  /** The player's map marks' words (6E Slice 5 part 2): camp smoke, night lights at a cult's
   * stone, a stash and a hoard, and the secret and known tails. */
  marks: {
    camp: string;
    lights: string;
    stash: string;
    hoard: string;
    secret: string;
    known: string;
  };
  /** Per cent each look that someone missing one test that is not `must` starts anyway. */
  luck: number;
  /** 6E balance: days a path opened by history or luck stays shut to anyone else. */
  apart: number;
  /** Days on a stage before the next (a stage's `hold` overrides). */
  hold: number;
  /** Days with no feed before they step back a stage. */
  starve: number;
  /** Per cent of the other grown-ups holding a tale of a sign before the valley knows. */
  known: number;
  /** Days between signs seen of one path. */
  seen: number;
  /** A light-fingered stash this big at the last stage, `days` held, is quietly rich. */
  rich: { count: number; days: number };
  /** The memory a holder keeps once the valley knows. */
  shamed: string;
  /** The hour of a winter night a drunkard walks home from the tavern (a stage's `snow`). */
  snowHour: number;
  /** The words when a light-fingered holder is caught and let off, a stage back. */
  letOff: string;
  /** The memories of a slanderer caught in a lie, and of the one lied about (dark `hear.ts`). */
  lied: { caught: string; about: string };
  /** The tale level (0 mildest) a grown-up must hold a sign's tale at to believe it. */
  believe: number;
  /** 6E Slice 2, the quack (dark `cure.ts`): a sickness passing within `days` of a cure is their
   * credit, unless a healer's draught came first (`shownUp`, the memory about that healer); at
   * `trusted` credits on the last stage they are trusted for life; `what` the cures' words. */
  cure: { days: number; trusted: number; shownUp: string; what: readonly string[] };
  /** 6E Slice 2, the miser (dark `hoard.ts`): the memory for life about whoever robbed the hoard. */
  robbedBy: string;
  /** 6E Slice 4 (engine cell): a grown-up with one of `traits`, no spouse, `misery` days low or
   * a fresh loss of close kin (`losses`) builds a cell `past` tiles beyond the town ring, `trees`
   * trees within `near`, water within `water`, `apart` from another cell, in `minutes` of free
   * time. */
  cell: {
    traits: readonly string[];
    misery: number;
    losses: readonly string[];
    /** Fresh memories about anyone that drive one apart too (a friend lost, shame, a refusal). */
    wounds: readonly string[];
    past: number;
    trees: number;
    near: number;
    water: number;
    apart: number;
    minutes: number;
    /** The dark path ending that brings a hermit home. */
    home: string;
    /** The Strange ways setting a founding people starts at, by its culture's magic. */
    ways: Readonly<Record<string, string>>;
  };
  /** 6E Slice 4 part B: the prophet's prophecy kinds (`memories` the ones each grows from), its
   * day `days` on; the tales whose holders may follow; a rite every `rite` days; `folk` the cult's
   * name when its faith has no schism name left ("{name}'s folk"); `recall` days back, a kind whose
   * lines the valley saw may be foretold again. */
  prophecy: {
    days: number;
    recall: number;
    kinds: readonly {
      id: string;
      word: string;
      /** The prophecy failed: "no wolves came down on the valley". */
      none: string;
      events: readonly string[];
      memories?: readonly string[];
    }[];
    tales: readonly string[];
    rite: number;
    folk: string;
    /** Traits that draw a holder of the tale to follow. */
    drawn: readonly string[];
  };
  /** A strange misfortune: a line of `event` (with a cause of type `after`), in words. */
  misfortune: readonly { event: string; word: string; after?: string }[];
  /** An accusation at the moot: `share` per cent agreeing; under Watch a second within `watch`
   * days casts out; the `shunned` memory under Welcome; `act` in the casting out's words; the
   * `roles` that make someone the zealot's mark (besides a hermit). */
  accuse: {
    share: number;
    watch: number;
    shunned: string;
    act: string;
    roles: readonly string[];
    /** A zealot ready to accuse with nobody to blame: the path's dry reason. */
    nobody: string;
    outcomes: Record<'shun' | 'watch' | 'drive' | 'again' | 'none', string>;
  };
  /** The memory a schemer's gift leaves, about them. */
  gift: string;
  /** The witch-hunter's tests, in order, one a season (`season` days): each a line's words and the
   * memory it leaves the tested; `days` the hunt's window for a spell or sign seen. */
  hunt: {
    season: number;
    days: number;
    tests: readonly { id: string; word: string; memory: string }[];
  };
  /** The false Gifted's tricks: `fail` per cent a trick fails before the one who paid (exposed,
   * charged as a cheat); `wise` tricks on the last stage, taken for a wise one for life; the words
   * of a claimed gift (`claims`, for those who think magic no harm) and of a charm against witches
   * (`charms`, for those who fear it); `failed` the reason a failed trick gives. */
  trick: {
    fail: number;
    wise: number;
    claims: readonly string[];
    charms: readonly string[];
    failed: string;
  };
}

export interface CallingsDef {
  /** Days between looks for a holder, and the hour of that day. */
  every: number;
  hour: number;
  callings: readonly CallingDef[];
  dark: DarkDef;
}

export interface CallingsDefs {
  callings: CallingsDef;
}
