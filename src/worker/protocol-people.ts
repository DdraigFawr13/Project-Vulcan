// The wire shapes of a person's needs and of where everyone stands (P2.2 onward), split from protocol.ts.
import type { AnswerView } from './protocol-law.ts';

/** A house people sleep in (8U Slice 4): its name and they, longest in the valley first. */
export interface HomeView {
  id: number;
  name: string;
  people: number[];
}

/** A person as the page shows them (P2.1): words from content, numbers from their rows. */
export interface PersonView {
  id: number;
  name: string;
  byname?: string; // once a tale gave them one (6B Bundle 5)
  race: string;
  raceName: string;
  cultureName: string;
  age: number;
  sex: string; // 'f' or 'm'
  /** The settlement they came from ('' for a plain seed), how far and which way. */
  home: string;
  homeDays: number;
  homeDir: string;
  trade: string; // the trade's skill name
  known: string; // the skill their home is known for, '' if none
  skills: { id: string; name: string; level: number; potential: number }[];
  best: PersonView['skills']; // their three best skills, best first
  /** The band's must-have skills (building, cooking) they are able in. */
  able: string[];
  traits: { name: string; description: string }[];
  look: { hair: string; hairColour: string; dress: string; mark?: string }; // dress.ts, faces.ts
  x: number;
  y: number;
  z: number;
  arrived: number; // the `people.arrived` line, or a stranger's `people.strangerCame`
  /** `alive`, `stranger` (at or walking to or from the green, P5.9), `dead` or `gone` (taken). */
  status: string;
  /** Taken by the Fair Folk and not yet home or mourned (P7 Slice 9): kept off the map. */
  taken?: TakenView;
}

/** One need or the mood as a bar (P2.2): filled to `share` %, the warning line at `line` %. */
export interface NeedView {
  name: string;
  share: number;
  line: number;
  /** The word for it now (Hungry, Fed, Content...); `low` while under its warning line. */
  word: string;
  low: boolean;
  /** The mood alone: the lowest there is, Miserable, which is an alert. */
  worst?: true;
  /** The line that explains it, for "why?". */
  why: number;
  /** What feeds it now, in words (P3.5): "plain room", "own bedroom"; beauty and privacy only. */
  feeds?: string;
}

/** One person's Health tab (P5.6, P5.8), all in words from content `health.words`. A person never hurt
 * has none. */
export interface HealthView {
  /** A red "+" on the strip while hurt; a "†" and a greyed face once dead. */
  badge?: 'hurt' | 'dead';
  /** Buried: they leave the strip. */
  buried?: true;
  text: string;
  /** Blood as a per cent, the warning line (they faint under it) and the word for it. */
  blood: { share: number; line: number; word: string; low: boolean };
  /** The six parts: bleeding, healing, lasting or none; and what shows of a wound that bled: blood
   * until it is bound (V-416). */
  parts: { id: string; name: string; status: string; shows?: 'blood' | 'bandage' }[];
  /** Open wounds (the dead's closed ones), each with the line it was taken on for "why?". */
  wounds: { title: string; status: string; cause: string; why: number; part: string }[];
  marks: { title: string; effect: string; story: string; why: number }[];
  /** What an open deep wound may leave, while there is no mark yet. */
  hint?: string;
  /** The illness showing now (P5.7), and the last one they are over and safe from. */
  illness?: IllnessView;
  pastIll?: string;
  /** The death line, for the dead. */
  death?: number;
}

/** A bout of illness on the Health tab (P5.7): its course, day `day` of about `of` (hatched
 * once grave), with the line it showed under for "why?". */
export interface IllnessView {
  title: string;
  day: number;
  of: number;
  grave: boolean;
  dayWord: string;
  ofWord: string;
  state: string;
  cause: string;
  draught?: string;
  catching?: string;
  why: number;
}

/** Where a person stands this tick (P2.3), sent with every snapshot so the screen can walk them,
 * with their mood, needs and what they are doing (P2.2) for the person panel. */
export interface WalkerView {
  id: number;
  x: number;
  y: number;
  z: number;
  mood: NeedView;
  needs: NeedView[];
  /** The worst of food, rest, warmth and water under its line, for a tag on the face (V-391):
   * `alert` once it has lasted a day or they are sick or hurt. */
  tag?: { word: string; alert: boolean };
  /** Why they need the player, in a word (8U Slice 3): "Hungry", "Ill", "Miserable"; none when they
   * don't. The band and the map mark exactly these people "!". */
  needsYou?: string;
  /** "Sleeping", "Eating", "Taking it easy"... */
  doing: string;
  /** Cast a spell in the last hour (P7 S9): their school, for a gilt glint on the map. */
  cast?: string;
  /** The same in words from content (P2.9), with the line where they took the work up, if any. */
  now: { text: string; why?: number };
  /** Every skill with its level, potential and practice towards the next level, as a % (P2.5). */
  skills: { id: string; name: string; level: number; potential: number; practice: number }[];
  /** The Work sheet (P2.5): each kind of work, its level for them (1 first to 4 last) and word,
   * and the line where they declined it since it last changed. */
  work: {
    job: string;
    name: string;
    /** The skill the work uses, if any, for the sheet to show beside it. */
    skill?: string;
    level: number;
    word: string;
    declined?: number;
    /** What the row's work waits on, colony-wide (V-195): "no pick in the valley". */
    waits?: string;
    /** The row's small line in place of its skill, colony-wide: Scouting's "Edwin is out for
     * wood, due home ..." or "nobody out; last trip home 4 days ago" (6W Slice 6). */
    about?: string;
  }[];
  /** Lying on the ground (P5.6, P5.8): `down` (hurt), `dead` (unburied), `buried` or `away` (out
   * of the valley, P6.5), neither drawn; `asleep` once they have got to bed;
   * `carried` the id of who carries them, so they are drawn over the carrier. */
  lying?: 'down' | 'dead' | 'buried' | 'away' | 'asleep';
  /** What someone asleep lies in, by where its pillow is: `v` north (a bedroll too), `h` west;
   * none on bare ground. */
  bed?: 'v' | 'h';
  carried?: number;
  /** The tools they hold, each with its hours left (V-088); owned like a bed, no lever. */
  tools: { id: number; kind: string; text: string }[];
  /** The old things they keep (P7 Slice 9), under Tools; none for one who keeps none. */
  kept?: KeptView[];
  /** What they wear, one row per garment in slot order (V-092, V-134); none when bare. */
  wearing?: WearingRow[];
  /** The outer garment drawn on them (V-190, Seen at Work Part 3): only while they are outdoors
   * below the warmth comfort line; none indoors, when warm or without one. */
  coat?: CoatView;
  /** Every memory they hold, strongest first (V-091, V-154): see MemoryView. */
  memories: MemoryView[];
  /** The tales they hold, newest first, and what they believe, strongest first (P6.3, V-155). */
  tales: TaleView[];
  beliefs: BeliefView[];
  /** Their byname (6B Bundle 5): the word, the tale as told when it stuck, what happened, and
   * the line that named them. */
  byname?: { word: string; text: string; truth: string; why: number };
  /** Who they see themselves as, and what they want of life (P6.4, V-156). */
  self: SelfView;
  /** What is on their mind (V-154), in quotes, and the line it comes from (0 for none). */
  thought: { text: string; why: number };
  /** Their answer to the work-hours law (P4.8); none while the law is Customary. */
  law?: AnswerView;
  /** Hurt, healed or dead (P5.6, P5.8); none for someone never hurt. */
  health?: HealthView;
  /** Their warmth warning line, 0 to 100, and why it is where it is (V-046), in words. */
  warmLine: { line: number; usual: number; text: string };
  /** Where they sleep and whether they want a home of their own (P5.14), in words. */
  home?: { text: string; why?: number };
  /** Family, and who taught whom (8U Slice 5): see TieView; none for one with no ties. */
  ties?: TieView[];
  /** What a child helps with, in words (P6.1). */
  childhood?: string;
  /** Their dark path (6E Slice 5): the one walked now and those walked before; none for one
   * who never set foot on one (never a child). */
  dark?: DarkView;
  /** New ways (6C Slice 6, V-221): the puzzle they are on and the ways they know; none when
   * neither. */
  ways?: PersonWaysView;
  /** The gift (P7 Slice 5, V-338): the Skills tab's section and, while `known` is set (Gifted
   * or stronger, not spent), the face's school mark; none for one with no gift. */
  gift?: GiftSheetView;
  /** A stranger's page while the band speaks or they walk away (P5.9); none for the colony. */
  stranger?: StrangerView;
  /** Seen at work (V-194): the motion of the job they stand working (jobs.json `motion`, with
   * its `effect`), none while they walk, rest or carry. */
  act?: ActView;
  /** The item art of the tool that serves the job they work or walk to (`item.iron-axe`). */
  held?: string;
  /** The item art of the load they carry (`item.logs`). */
  load?: string;
}

/** Another person someone is tied to (8U Slice 5): a sentence for each tie, with its line. */
export interface TieView {
  id: number;
  name: string;
  /** The first tie's kind, which dyes the cord. */
  kind: 'kin' | 'taught';
  said: { text: string; why?: number }[];
}

/** A job's look while it is worked (V-194): the drawn motion and what flies from it. */
export interface ActView {
  motion: 'swing' | 'dig' | 'crouch' | 'stir' | 'bench';
  effect?: { kind: 'specks' | 'puff' | 'drift'; colours: readonly string[]; count: number };
}

/** A worn garment: its slot, name and worth, the second line, and the line that made it. */
export interface WearingRow {
  slot: string;
  text: string;
  detail: string;
  why?: number;
}

/** The coat drawn on a villager (V-190): its drawing (clothes.json `art`), per cent of life left,
 * worth id and the look the engine's numbers give it: `ragged` in its last `clothes.ragged` per
 * cent, `fine` at the finest worth, else `plain`. */
export interface CoatView {
  art: string;
  left: number;
  worth: string;
  look: 'plain' | 'ragged' | 'fine';
}

/** The Stock sheet's Clothes lines: the spares of each slot, and what the colony holds to make
 * more. */
export interface ClothesPlate {
  slots: { name: string; text: string }[];
  making: string;
}

/** A stranger's page (P5.9): who and from where, why they came, what they bring, what now. */
export interface StrangerView {
  /** "A stranger at the green · orc of the Ghor, 31" */
  who: string;
  rows: { name: string; text: string; why?: number }[];
  foot: string;
}

/** A held memory (V-154): its name ("The hungry spring"), band, a line on why it matters and
 * how long it stays ("+8 mood, 2 days left." or "Hungry on 46 days, … stays until 5 Mistmonth."
 * with how it leans on the law while fresh, P4.8), and the line that made it, for "why?". */
export interface MemoryView {
  text: string;
  band: 'Light' | 'Heavy' | 'Lasting';
  note: string;
  why: number;
}

/** A tale held (V-155): how they came by it, their version, what happened when it differs, where
 * they got it ("Saw it", "Learned it from the hall wall, 6 Thawmonth") and its line, for "why?". */
export interface TaleView {
  how: 'Saw' | 'Word' | 'Heard' | 'Read';
  text: string;
  truth?: string;
  from: string;
  why: number;
  story?: number; // its page (P8 Slice 11); none for one that names a child
}

/** A belief held (V-155): "Is sure the woods around the valley are dangerous", and the line
 * that last fed it. */
export interface BeliefView {
  text: string;
  why: number;
}

/** Who someone is (V-156): each role in words ("Sees themselves as the provider.") with what most
 * made it and its line, and their ambition, if any, with the line that set it. */
/** One ambition on the Memories tab (6U Slice 8, V-290 q3). */
export interface AmbitionRowView {
  /** "Now", "Met", "Given up", "Lost" or "Died". */
  band: string;
  /** "Wants a full larder." */
  text: string;
  /** The turn it was taken at, and how close it is or how it ended. */
  note: string;
  /** Its end line, else the line that set it. */
  why: number;
}

/** One pastime on the Spare time block (6U Slice 8, V-290 q2): last season's hours and what it
 * left. */
export interface SpareRowView {
  hours: number;
  /** "Fishing". */
  name: string;
  /** "14 fish for the store." */
  left: string;
}

export interface SelfView {
  roles: { text: string; note: string; why: number }[];
  /** 6U Slice 8: every ambition held, newest first (replaces the one ambition row). */
  ambitions: AmbitionRowView[];
  /** 6U Slice 8: last season's spare time; none for a child. */
  spare?: SpareRowView[];
  /** P6.7: how far a grievance has carried them past refusing (an act step), and why. */
  defiance?: { text: string; note: string; why: number };
  /** 6B: their faith, devotion and title ("The Wells · devout · Wellkeeper"), what it holds
   * sacred, and the line that named them priest (0 otherwise). */
  faith?: { text: string; note: string; why: number };
  /** 6B Bundle 6 (V-189 q8): the calling they hold ("Holds a calling: the master mason."), what
   * it does and their masterwork if made, and the line that gave it. */
  calling?: { text: string; note: string; why: number };
}

/** A way on screen (6C Slice 6, V-221): its words, a second line, and the line behind it when
 * that line explains more than the world's beginning. */
export interface WayRow {
  text: string;
  note: string;
  why?: number;
}

/** A person's new ways (V-221): "Puzzling over a cleaner smelt: 2 of 4 hints." with the line that
 * began it, a row for each hint and its line, and how many are left; then each way they know with
 * how they came by it, when and what it does. */
export interface PersonWaysView {
  puzzle?: {
    text: string;
    why?: number;
    hints: { text: string; why?: number }[];
    left: string;
  };
  known: WayRow[];
}

/** The colony's ways under the New Ways law (V-221): each way a living colonist knows, with who
 * and what it does, `none` when there are none yet, and what is being puzzled over. */
export interface ColonyWaysView {
  known: WayRow[];
  none?: string;
  puzzled: WayRow;
}

/** A dark path on the person sheet (6E Slice 5): the one walked now, if any, as a line for
 * under Thinking and rows for the Memories tab (Now, Began, Secret or Known, Ends if), each with
 * the line behind it (0 for none); and those walked before, a line each. */
export interface DarkView {
  now?: {
    /** "the zealot" */
    name: string;
    known: boolean;
    line: { text: string; why: number };
    rows: { band: string; text: string; note?: string; why: number }[];
  };
  past: { text: string; why: number }[];
}

/** One taken by the Fair Folk, while away (P7 Slice 9, V-364 q4): their page's rows. */
export interface TakenView {
  /** Months of the year and a day gone by, of how many. */
  months: [gone: number, of: number];
  rows: { name: string; text: string; why?: number }[];
}

/** An old thing kept (P7 Slice 9, V-364 q3): its name ("old torc") and its rows, each with why?
 * to its line where one holds its cause. */
export interface KeptView {
  name: string;
  rows: { name: string; text: string; why?: number }[];
}

/** Magic on a tile's page (P7 S9): a heading, Secret or Known for dark-path rows, then rows. */
export interface MagicSection {
  head: string;
  tag?: 'Secret' | 'Known';
  rows: { name: string; text: string; why?: number }[];
}

/** A row of the gift section: its band word, the text, why? to a line, an aside, and the school
 * mark before the text (spell lines). */
export interface GiftRow {
  band: string;
  text: string;
  why?: number;
  note?: string;
  mark?: string;
}

/** The person sheet's gift section (P7 Slice 5, V-338), for the player alone. */
export interface GiftSheetView {
  /** The school's id, for its mark. */
  school: string;
  /** "Secret" or "Known" for the Gifted and stronger; none for a faint or spent gift. */
  tag?: string;
  /** Set (true or false) for the Gifted and stronger: the face carries the mark, hollow while
   * secret, filled once known; none for a faint or spent gift. */
  known?: boolean;
  rows: GiftRow[];
}
