// The wire shapes of the growing town on screen (6D Slice 4, V-244): the stage word by the clock,
// the town page it opens and the hall's page with its last moot.
import type { WallView } from './protocol-legends.ts';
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
  /** Its walls and all within, in tiles: what the page outlines and shows. */
  box: { x: number; y: number; w: number; h: number };
  /** "The cottage south-west of the green is the hall: 8 places." */
  summary: string;
  /** The aside under the page's title. */
  sub: string;
  /** "The moot meets here every 7 days, at 19:00." */
  page: string;
  holds: string;
  /** "8 tiles inside: 8 places". */
  room: string;
  /** "Day 14 of Mistmonth, at 19:00". */
  next: string;
  /** "A new hall is planned north of the green (Build sheet).", while one is. */
  plan?: string;
  /** The boards on its wall (P8 Slice 11). */
  wall: WallView;
  last?: MootView;
}

/** The market page (6D Slice 8): the carts, what comes next, the lord's market right. */
export interface MarketView {
  /** The aside under the title. */
  sub: string;
  /** "Not granted yet. It needs the lord's favour at 75 (now 52) and the town a village (it is)." */
  right: string;
  /** The line it was granted by, once it is. */
  rightLine?: LedgerLine;
  /** "After the sowing, on Day 1 of Bloommonth, from Fjorvik.", or the next market day. */
  next: string;
  /** The last market day's line, once one was held. */
  lastDay?: LedgerLine;
  /** The carts that came this year, newest first. */
  carts: LedgerLine[];
  /** Where carts wait on the green now, and the built market cross: a tap there opens this page. */
  spots: { x: number; y: number }[];
  cross?: { x: number; y: number };
}

/** The town page's head (6U Slice 8, V-290 q1): the valley's name once it has one, and what it
 * is known for: each lean known, failing, open or gone, with why?. */
export interface KnownView {
  /** The valley's own or charter name, for the page's title. */
  name?: string;
  /** The aside under the title. */
  aside: string;
  leans: {
    /** "fish", "iron". */
    word: string;
    state: 'known' | 'failing' | 'open' | 'gone';
    /** "known since Day 1 of Mistmonth, Year 2". */
    when: string;
    /** The bar it passed, or the land that opened it; '' for failing and gone. */
    note: string;
    why: number;
  }[];
}

/** The town's way (6E Slice 8, V-329): the town path that holds, for the word under the clock and
 * the town page's first block, and the ways walked before. */
export interface TownWayView {
  /** "The town's way". */
  head: string;
  /** "Hard town", while one holds: it takes the stage word's place under the clock (q1). */
  word?: string;
  /** "Skarnminedale, the hard town". */
  title?: string;
  /** "The hard town". */
  epithet?: string;
  /** "since Day 28 of Bloommonth, Year 2". */
  since?: string;
  /** Why it began and the share behind it, from its row ('' for an older row). */
  why?: string;
  /** The line that began it, for why?. */
  line?: LedgerLine;
  /** What it leans people to do, and what a child grown in it carries. */
  lean?: string;
  /** "Ends if …". */
  ends?: string;
  /** "No way holds the town now.", while none does. */
  now?: string;
  /** "Ways walked before". */
  beforeHead: string;
  /** The ways walked before, a line each ("The hard town, from … to …."). */
  before: string[];
  /** "No other way before this one.", when there were none. */
  none?: string;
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
  /** The market page (6D Slice 8). */
  market: MarketView;
  /** The page's title and Known for block (6U Slice 8). */
  known: KnownView;
  /** The town's way (6E Slice 8), once the town has walked one. */
  way?: TownWayView;
}
