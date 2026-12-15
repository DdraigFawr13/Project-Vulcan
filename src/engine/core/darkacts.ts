// What a dark path's stage does (6E, V-250; P7): split out of callings.ts, which reached its size
// limit. Read where each act bites, through engine entity `dark.ts` (`darkActs`).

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
  /** P7 Slice 7 part 3, the weather-caller (rite `call.ts`): calls once in `every` days of need,
   * `harder` power more, overcasting. */
  call?: { every: number; harder?: number };
  /** Part 4, the hungry stone (rite `stone.ts`): offerings of `count` goods once in `every` days;
   * a beast from the flock once in `every`. */
  offer?: { every: number; count: number };
  beast?: { every: number };
  /** P7 Slice 8, the necromancer (rite `dead.ts`): sits at the grave, speaks with the dead, raises
   * one, each once in `every` days. */
  sit?: { every: number };
  speak?: { every: number };
  raise?: { every: number };
  /** Part 2, the fey-touched (rite `fey.ts`): lost a night, gifts at the door, bargains of `count`
   * goods, each once in `every` days; `taken` for a year and a day. */
  lost?: { every: number };
  gifts?: { every: number };
  bargain?: { every: number; count: number };
  taken?: boolean;
}
