// The player's clock (Phase 6T, V-191): speeds, jumps, what stops play and the recaps. Settings of
// the worker, never game commands, so none enters the command log (V-041).
import type { EventData } from '../engine/index.ts';
import type { NextView } from './protocol-lives.ts';
import type { LedgerLine } from './protocol.ts';

/** 0 is paused; 1 to 6 run 10, 30, 100, 200, 400 and 800 game minutes a second. */
export type Speed = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const TICKS_PER_SECOND: Readonly<Record<Speed, number>> = {
  0: 0,
  1: 10,
  2: 30,
  3: 100,
  4: 200,
  5: 400,
  6: 800,
};
/** Game minutes a second while a fight's blows fall, whatever the speed set (P8 Slice 10, V-440). */
export const BLOWS_PER_SECOND = 1;
/** The running speeds, slowest first. */
export const SPEEDS = [1, 2, 3, 4, 5, 6] as const;

/** Next event runs to the next line set to Pause or Slow; the others to the first day of the next
 * month, season or year at 00:00, stopping early only on a Pause line. */
export type JumpSpan = 'next' | 'month' | 'season' | 'year';

/** What a notable line of a kind does to the clock: Pause stops it, Slow drops it to 1× and leaves
 * it there, Note only adds the line to the alerts, Quiet leaves it in the ledger and chronicle
 * with no alert (V-391). */
export type StopAct = 'pause' | 'slow' | 'note' | 'quiet';

/** The player's setting per stop kind (content `stops`); a kind left out keeps its default. */
export type StopSettings = Readonly<Record<string, StopAct>>;

/** A jump under way: where it lands in words, and for a span how far it has come (0 to 1). */
export interface JumpView {
  span: JumpSpan;
  to: string;
  done?: number;
}

/** How the last jump ended, sent once (6T fix A): it landed, so the page opens the recaps it
 * passed; or it stopped early on a Pause line (`line`), so the page shows that line with Jump on
 * (the same span again, which lands where this one was going, `to`) and Stay here; or the player
 * stopped it (neither). Recaps a jump passed open only when it lands. */
export interface JumpEndView {
  span: JumpSpan;
  to: string;
  landed: boolean;
  line?: LedgerLine;
}

/** Where each jump would land from now: "1 Seedmonth", "1 Highsun, summer", "1 Thawmonth, Year 2". */
export interface LandingsView {
  month: string;
  season: string;
  year: string;
}

/** Which recaps pause play and open (V-191): the page's device switches, both on by default. */
export interface RecapSettings {
  season: boolean;
  year: boolean;
}

/** A recap as the page shows it (slice 3): the line above its title, the title, and its sections
 * in order, each with a heading (none for a year's season paragraphs) and sentences, each sentence
 * with the ledger lines it tells, for "why?". */
export interface RecapView {
  id: number;
  kind: 'season' | 'year';
  kicker: string;
  title: string;
  /** `tale` opens the page of the tale a sentence says (P8 Slice 11). */
  sections: {
    id: string;
    head?: string;
    sentences: { text: string; lines: LedgerLine[]; tale?: number }[];
  }[];
  /** With nobody followed, whom the player might follow (8P Slice 6). */
  suggest?: NextView[];
}

/** A decision card (Phase 8P Slice 2, V-390): its kicker, title and words, the plates whose lever
 * would change something (each with the lever's own command; Say nothing has none), and the line
 * it answers (for "why?"). */
export interface CardView {
  id: number;
  kind: string;
  kicker: string;
  title: string;
  body: string;
  plates: {
    id: string;
    name: string;
    cost: string;
    command?: { kind: string; data: EventData };
    /** Whose figure it shows: the founder who asks for a promise (8P Slice 5). */
    person?: number;
    /** Where its lever stands now (a law's setting, a stock's level, a Build row's), so a choice
     * made is not sent over an order given since. */
    at?: string;
    /** It would break the founding promise: the words that say so. */
    warn?: string;
  }[];
  line: number;
  /** Whom it is about, for their face on the card: a person, or the dragon. */
  about?: number;
  /** Another card is open behind it, asked once this one is answered. */
  more?: true;
}

/** How long ticks take (ms of worker time): mean and 95th percentile, and the slowest system. */
export interface TimingView {
  mean: number;
  p95: number;
  slowest: string;
  slowestMs: number;
}
