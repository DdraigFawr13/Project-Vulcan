// The wire shapes of the Laws page and a person's answer (P4.8), split from protocol.ts.
import type { ColonyView } from './protocol-colony.ts';
import type { LordView } from './protocol-lord.ts';
import type { LedgerLine } from './protocol.ts';
import type { ColonyWaysView } from './protocol-people.ts';

/** Hours of work and bed, in whole hours. */
export interface HoursView {
  workFrom: number;
  workTo: number;
  sleepFrom: number;
  /** Today's first light and dusk in hours, decimals (P5.13), for the strip's lit hours. */
  dawn: number;
  dusk: number;
}

/** A person's answer to a law (P4.8, V-091): obeys, grumbles or refuses, with the reason. */
export interface AnswerView {
  person: number;
  name: string;
  answer: 'obeys' | 'grumbles' | 'refuses';
  /** "Hrakmar refuses the long days and keeps the customary hours." */
  text: string;
  /** What weighed for and against, in words ("hardy", "in good spirits", "saw Hrakmar refuse"). */
  for: string[];
  against: string[];
  /** The lines behind the memories that weighed, for "why?" beside the reason. */
  links: { text: string; why: number }[];
  /** The line where they last answered. */
  why: number;
  /** "since 19:30, Day 1 of Seedmonth" */
  since: string;
}

/** The Laws page (P4.8): the work-hours law, its setting, this season's hours and the band's
 * answers, refusals first. */
export interface LawView {
  id: string;
  name: string;
  setting: string;
  settings: { id: string; name: string }[];
  /** The law's hours this season, and the customary ones. */
  hours: HoursView;
  customary: HoursView;
  /** Each setting's hours in words for this season and the rest of the year. */
  about: string;
  /** "Set to Long days at 19:30, Day 1 of Seedmonth." or "Customary since the band arrived." */
  since: string;
  why: number;
  answers: AnswerView[];
  /** The Strangers law (P5.9), below the work-hours law. */
  strangers: StrangersLawView;
  /** P6.5: Rations, Sickness and Punishment, below it. */
  ruled: RuledLawView[];
  /** P6.6: standing, the elder and petitions, at the sheet's head. */
  colony: ColonyView;
  /** P8 Slice 3 (V-378): the bell plate at the alert line's end. */
  bell: RingView;
  /** 8P Slice 3 (V-395 q4): what each law caused this year, by law id. */
  came: Record<string, CameView>;
}

/** What a law caused this year: the count in words and up to three results (8P Slice 3). */
export interface CameView {
  tally: string;
  lines: LedgerLine[];
}

/** The bell plate (P8 Slice 3): ringing, with the line that rang it. */
export type RingView = { ringing: false } | { ringing: true; why: number };

/** The Militia law's "When the bell rings" block (P8 Slice 3, V-378 q4): the safe places to name
 * (biggest first, about how many each holds), the one named (0: each to their home), and words. */
export interface BellView {
  head: string;
  goes: string;
  home: string;
  safe: number;
  places: { id: number; name: string; holds: number }[];
  note: string;
  child: string;
  /** The line that named the safe place. */
  why?: number;
}

/** One of the 6A laws (P6.5, V-157): its setting, what it does in words and everyone's answer. */
export interface RuledLawView {
  id: string;
  name: string;
  setting: string;
  /** `short`: the button's name where `name` is too long for 390 px (6D Slice 4). */
  settings: { id: string; name: string; short?: string }[];
  /** What the setting does; for Rations, what the store holds and how long it lasts. */
  about: string;
  since: string;
  why: number;
  answers: AnswerView[];
  /** The Militia law (P8 Slice 3): where the rest go at the bell. */
  bell?: BellView;
  /** The Feasts law (6B): the feast days, the harvest home first. */
  days?: FeastDayView[];
  /** The New Ways law (6C Slice 6, V-221): the ways the colony knows, and what is puzzled over. */
  ways?: ColonyWaysView;
  /** The Lord law (6C Slice 4): who the lord is and his favour. */
  lord?: LordView;
  /** The Punishment and Killing laws (6E Slice 5): this year's hearings at the moot in one line,
   * and the last three hearing lines, newest first. */
  heard?: { tally: string; lines: LedgerLine[] };
  /** The Strange ways law (6E Slice 5): who keeps strange ways in the valley, a row each, or
   * `none` in words. */
  strange?: { rows: { text: string; why: number }[]; none?: string };
  /** The Gifted the valley knows of (P7 Slice 5, V-338 q4), with the Strange ways law: a row
   * each with their school's mark and why? to the tale's line; a secret Gifted is never here. */
  gifted?: KnownGiftedView;
  /** The dead law (6E Slice 8, V-329 q2): what each setting does, how each faith held in the
   * valley takes it, this year's dead by how they were laid to rest, and the last three lines. */
  dead?: {
    each: string;
    faithsHead: string;
    /** "The Blood Moon" (its holders): "for Burn, against Bury." */
    faiths: { name: string; n: number; text: string }[];
    noFaith?: string;
    yearHead: string;
    tally: string;
    lines: LedgerLine[];
  };
}

/** A feast day on the Laws page (6B): "Cart Day, 1 Thawmonth", why it is kept and whether the law
 * keeps it, and the line that asked for it. */
export interface FeastDayView {
  text: string;
  note: string;
  why: number;
}

/** The Strangers law (P5.9, V-117): its setting, what each does, the band's last word on a
 * stranger and, when a split went to the law, everyone's answer, grumbles first. */
export interface StrangersLawView {
  id: string;
  name: string;
  setting: string;
  settings: { id: string; name: string }[];
  /** How the band and the law decide, each setting in words. */
  about: string;
  /** "Those in need, the custom since the colony began." or "Set to Closed at …". */
  since: string;
  why: number;
  /** "Durza of Kraghthar, 9 Leaffall: 2 for, 3 against. Split, so the law decided: …" */
  verdict?: { text: string; why: number };
  answers: AnswerView[];
}

/** The Strange ways law's list of the Gifted the valley knows of (P7 Slice 5). */
export interface KnownGiftedView {
  head: string;
  /** The Gift's words for the setting in force (Slice 4). */
  ways?: string;
  rows: { text: string; why: number; school: string }[];
  note: string;
  none?: string;
}
