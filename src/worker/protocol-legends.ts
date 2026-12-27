// The wire shapes of the legends (P8 Slice 11, V-446): a tale's page, the boards on the hall wall and
// the Ledger's Legends tab. Every word is the worker's (GAME-02).

/** The picture a board carries: what kind of tale, and how bent (tales.json levels). */
export interface BoardArt {
  kind: string;
  level: number;
}

/** What is asked for and answered here. */
export type LegendsAnswer =
  { type: 'talePage'; page: TalePage | undefined } | { type: 'legends'; legends: LegendsView };

/** One tale: what most tell beside what happened, how it grew and where it stands. */
export interface TalePage {
  id: number;
  title: string;
  /** "Winter, year 1", when it happened. */
  when: string;
  art?: BoardArt;
  /** The words most tell, in quotes. */
  told: string;
  /** "9 of the 10 who know it tell it so. Nobody tells it as it was, not even Skafdin." */
  knows: string;
  /** What happened, a line each. */
  truth: { text: string; why: number }[];
  /** Each new version, the song, the stone, the byname and the board, oldest first. */
  grew: { day: string; text: string; why: number }[];
  stands: string;
  /** The page of the danger it happened in. */
  danger?: { id: number; words: string };
}

/** The boards on the hall wall. */
export interface WallView {
  /** Newest first; `story` opens the tale's page. */
  boards: { story: number; title: string; text: string; art: BoardArt }[];
  /** "Cut by Skafar, as he tells them. Room for 8 more." */
  note: string;
}

/** The Legends tab: the tales that stand, most told first, and the dead of the valley, last first. */
export interface LegendsView {
  tales: { story: number; top: string; title: string; text: string; lost?: string }[];
  dead: { person: number; top: string; name: string; text: string; why: number; life?: string }[];
}
