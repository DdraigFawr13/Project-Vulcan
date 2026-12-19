// The great work's views (6U Slice 8, V-290 q6, q7): its Build sheet row and its marks on the map.
/** The great work's Build sheet row (6U Slice 8, V-290 q6). */
export interface GreatWorkRow {
  id: number;
  /** The Big work row's level: raised or lowered, never off. */
  want: { level: number; word: string };
  /** "The Anvildale weir". */
  name: string;
  state: 'chosen' | 'building' | 'done' | 'ruin' | 'dropped';
  /** "The Anvildale weir, north-west of the green: the body is rising." */
  words: string;
  /** Footing, body and crown: done, being laid (parts standing of all) or to come. */
  stages: { name: string; state: 'done' | 'now' | 'later'; laid: number; all: number }[];
  /** What the stage being laid waits for, while building. */
  waits?: string;
  /** The moot's choice, the siting and the end: each line's words and id, for why?. */
  chose?: { text: string; line: number };
  here?: { text: string; line: number };
  ended?: { text: string; line: number };
  /** The site's middle, for Show the site (the view only). */
  at?: { x: number; y: number };
  /** Send back, once, while sited with nothing laid. */
  back: boolean;
  sent: boolean;
  /** From the first day nothing is laid while building: days, the warning and the end. */
  untouched?: { days: number; warn: number; abandon: number; text: string };
}

/** A great work on the map (6U Slice 8, V-290 q7): its site, its label and, finished, its
 * centrepiece's art. */
export interface WorkMark {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  art?: string;
  /** A stone circle's stages standing (1 ring, 2 standing stones, 3 lintels; P7 S9). */
  circle?: number;
}
