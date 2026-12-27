// The wire shapes of dangers on screen (P8 Slice 10, V-440): the danger line under the weather and
// the page it opens. Every word is the worker's (GAME-02); a kind is data, so a new threat needs no
// new shape.
import type { LedgerLine } from './protocol.ts';

/** One danger that lasts now, as the danger line says it: `what` alone when the line is short of
 * room, else with `where` and then `when`. */
export interface DangerLine {
  id: number;
  kind: string;
  /** "Raiders of Azgahold camp". */
  what: string;
  /** "north-west"; empty when it has no place. */
  where: string;
  /** "6 days left" when its end is known, "day 9" when not; empty on its first day. */
  when: string;
  /** It has lasted long and nothing presses: the line shrinks to a round "!". */
  small?: true;
  /** Where it is on the surface, for the patch at the map's edge. */
  at?: { x: number; y: number };
}

/** A danger past: "the raid from Azgahold", and the tick it was over. */
export interface DangerOver {
  id: number;
  words: string;
  at: number;
}

export interface DangersView {
  /** Gravest first. */
  now: DangerLine[];
  /** The last to end, newest first. */
  over: DangerOver[];
  /** "1 now, 3 past", for the Valley page's door. */
  count: string;
}

/** Where a row of the page leads: a law's page, the Building page, another danger's page, or a
 * lever pulled at once. */
export type DangerTap =
  | { law: string }
  | { build: true }
  | { danger: number }
  | { command: string; data: Record<string, string | number> };

/** A row that can be tapped: a lever with its setting now, or a danger past. */
export interface DangerRow {
  name: string;
  /** The setting now, in ember. */
  now?: string;
  text: string;
  tap?: DangerTap;
}

export interface DangerPage {
  /** 0 for the list of them all. */
  id: number;
  title: string;
  who: string;
  over?: true;
  at?: { x: number; y: number };
  rows: { name: string; text: string; why?: number }[];
  /** "What we can do", "What might have helped". */
  head: string;
  can: DangerRow[];
  /** Said in place of `can` when there is nothing. */
  none?: string;
  /** The other dangers now, while this one lasts. */
  also?: DangerRow[];
  lines: LedgerLine[];
}
