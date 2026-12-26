// The Defences and Caves rows' view (P8 Slice 3 part 2, Slice 7), split from protocol-build.ts to keep it under
// 400 lines.

/** The Defences row (P8 Slice 3 part 2, V-385). */
export interface DefenceRow {
  want: { level: number; word: string };
  /** The guard post and watch post asked: `plan` or `built`, where, and why each was asked. */
  works: { id: number; name: string; state: string; x: number; y: number; why: string }[];
  /** What the colony would put up next and why; none while a work is planned. */
  next?: string;
  /** "Arn stands guard tonight.", while someone does. */
  guard?: string;
}

/** The Caves row (P8 Slice 7, V-440): the miners' order and each cave with something in it. */
export interface CavesRow {
  /** The miners' order in force: a setting's id in content `below.row`. */
  order: string;
  /** How the caves stand, under the row's name; `look` once something there is known to stir. */
  now: string;
  look?: true;
  /** Each opened cave with something in it, in words. */
  dens: { id: number; text: string; state: string }[];
  /** What walling the open ones takes of what is held; none with nothing to wall. */
  need?: string;
}

/** What the Build view holds of them; no Caves row until a cave with something in it is open. */
export interface DefenceRows {
  defence: DefenceRow;
  caves?: CavesRow;
}
