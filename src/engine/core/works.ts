// What the big work module reads from content (works.json, 6U Slice 7, V-288).

/** One kind of big work: the lean it answers (`lean`) or the trouble (`trouble`), what it is
 * sited by, and how a finished one answers its cause (`answer`, its `words` for lines). */
export interface WorkKindDef {
  id: string;
  title: string;
  lean?: string;
  trouble?: string;
  by: 'lean' | 'store' | 'green' | 'burial' | 'bridge' | 'river' | 'aura';
  /** Offered only while law `law` stands at setting `to` (the turned river: The land, Bend it). */
  law?: { law: string; to: string };
  /** Its own stages in place of the works' (the turned river: bed, dam, letting in). */
  stages?: readonly { name: string; parts: readonly string[] }[];
  answer: {
    kind: 'quick' | 'fish' | 'meat' | 'pilgrim' | 'spoil' | 'fade' | 'bridge' | 'river' | 'none';
    jobs: readonly string[];
  };
  words: string;
}

export interface WorksDef {
  row: { name: string; start: number };
  felt: number;
  after: number;
  abandon: number;
  warn: number;
  retry: number;
  answer: number;
  size: { w: number; h: number };
  /** Each stage: its name and its part, whichever of `parts` has the most material in reach. */
  stages: readonly { name: string; parts: readonly string[] }[];
  finished: { by: number; days: number; text: string };
  ruined: { by: number; days: number; text: string };
  memory: string;
  elder: string;
  /** The turned river (6F Slice 7, V-304 q2): the river within `reach` of the green is turned; the
   * stretch runs `margin` tiles of river past it each way; its new bed is dug on ground at most
   * `rise` metres over the river where it leaves, away from the homes, at most `longest` tiles. */
  river: { reach: number; margin: number; rise: number; longest: number };
  /** The stone circle (P7 Slice 7, V-354): footprint within `near` of an aura spot; near a
   * finished one, `power` more, lessons `lessons` times, a cast's rest `rest` per cent; voices
   * of the peoples whose magic view is in `speak`. */
  circle: {
    near: number;
    size: { w: number; h: number };
    power: number;
    lessons: number;
    rest: number;
    speak: readonly string[];
    /** Part 3: a teacher takes a pupil there one day in this many. */
    trip: number;
  };
  kinds: readonly WorkKindDef[];
}

export interface WorksDefs {
  works: WorksDef;
}
