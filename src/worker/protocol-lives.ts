// The wire shapes of a life in short and who to follow (Phase 8P Slice 6, V-420).

/** One moment of a life: its day ("16 Bloommonth"), its sentence, and the line behind "why?". */
export interface MomentView {
  day: string;
  text: string;
  why: number;
}

/** Someone who could be followed: who, and why them in a line, with the ledger line it comes from
 * (0 for none). */
export interface NextView {
  person: number;
  text: string;
  why: number;
}

/** A person's life: how they came, and each season's weightiest moments. */
export interface LifeView {
  person: number;
  name: string;
  sex: string;
  opening: { text: string; why: number };
  /** "Spring, year 1", then the season alone while the year lasts. */
  seasons: { title: string; told: MomentView[] }[];
  /** Whom they leave behind, once they are dead or gone. */
  next?: NextView[];
}
