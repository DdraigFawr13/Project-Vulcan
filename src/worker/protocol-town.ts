// The wire shapes of the growing town on screen (6D Slice 4, V-244): the stage word by the clock,
// the town page it opens and the hall's page with its last moot.
import type { LedgerLine } from './protocol.ts';

/** One stage on the town page's way up. */
export interface StageView {
  /** "Hamlet". */
  name: string;
  /** Reached (`done`), the stage now (`now`), the next one (`next`) or further off (`later`). */
  state: 'done' | 'now' | 'next' | 'later';
  /** "from Day 21 of Highsun, Year 1", "waits on 2 things", or ''. */
  when: string;
  /** What reaching it meant, or what it still waits on. */
  note: string;
}

/** The last moot held, for the hall's page. */
export interface MootView {
  /** "Day 7 of Mistmonth". */
  day: string;
  /** "9 came, 3 stayed home, 1 stood outside the door", or "Nobody came". */
  sum: string;
  /** Who came, the elder named so ("Kolbur (the elder), Skafar and Modin"). */
  came: string;
  /** Who stood outside the full hall, '' for nobody. */
  outside: string;
  /** Who stayed home over a grudge, each with why and the line that said so. */
  stayed: { name: string; why: string; line: number }[];
  /** The lines the moot heard: who missed it, the vote, petitions, a law talked over. */
  heard: LedgerLine[];
}

/** The hall (6D Slice 3), for its page and the town page. */
export interface HallView {
  /** The hall's house row and its rooms: a tap on their tiles opens this page. */
  houses: number[];
  /** Its door, for Show the hall (the view only). */
  at: { x: number; y: number };
  /** "The cottage south-west of the green is the hall: 8 places." */
  summary: string;
  /** The aside under the page's title. */
  sub: string;
  holds: string;
  /** "8 tiles inside: 8 places". */
  room: string;
  /** "Day 14 of Mistmonth, at 19:00". */
  next: string;
  /** "A new hall is planned north of the green (Build sheet).", while one is. */
  plan?: string;
  last?: MootView;
}

/** The town's stage and its page (6D Slice 4). */
export interface TownView {
  /** The stage's name for the word by the clock and the page's title ("Village"). */
  word: string;
  /** The line the stage was reached by; none at the camp. */
  line?: LedgerLine;
  stages: StageView[];
  hall?: HallView;
  /** While there is no hall yet. */
  noHall?: string;
  /** The latest homes set out under the Town ways law, newest first, for the Laws sheet. */
  homes: LedgerLine[];
}
