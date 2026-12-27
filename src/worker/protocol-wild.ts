// The wire shapes of the wild valley (Phase 5A Bundle 2), split from protocol.ts: the animals the
// map draws, the page an animal opens, and the leftovers the Stock sheet counts.
import type { LedgerLine } from './protocol.ts';
import type { FlockPlate } from './protocol-flock.ts';
import type { TitheView } from './protocol-lord.ts';

/** A live animal on the surface, sent when any of them moves (like the walkers, V-110). */
export interface AnimalView {
  id: number;
  /** The art kind: `animal.<kind>.<e|w>.<0|1>`. */
  kind: string;
  x: number;
  y: number;
  facing: 'e' | 'w';
  /** On its way somewhere or running: the walk frames play. */
  moving: boolean;
}

/** The page of an animal's herd or of the predator pack, all words from the worker (GAME-02). */
export interface AnimalPage {
  id: number;
  /** "Red deer", "Wolf". */
  title: string;
  /** The line under the title: where the herd lies, or whose pack it is. */
  who: string;
  rows: [string, string][];
  /** Its last two lines, newest first, each with "why?". */
  lines: LedgerLine[];
}

/** What the kill leaves in the store (Stock sheet's Leftovers block) and the game and fish that
 * count as food. */
export interface LeftoversView {
  items: { item: string; name: string; have: number }[];
  game: number;
  fish: number;
  /** The tame flock and its hay, once a pasture stands (Bundle 3). */
  flock?: FlockPlate;
  /** The tithe block at the top of Stock, once the lord is named (6C Slice 4). */
  tithe?: TitheView;
  /** Tools (V-391): what broke this season in words, and a warning per needed kind with none
   * left ("No axe left: no felling until someone knaps or smiths one."). */
  tools?: { broke: string; none: string[] };
}

/** A fight on the map (P8 Slice 3 part 4, V-378 q1), sent only while there is something to draw:
 * the foes, those who face them and the ways of those who run, while it lasts; the blood fights
 * drew in the last days. Tiles, surface only; a pure read of the engine (`fightScene`). */
export interface FightView {
  foes: { id: number; x: number; y: number }[];
  stand: { id: number; x: number; y: number }[];
  /** Raiders and beasts among us whom nobody faces, and those who came but will not strike. */
  about: { id: number; x: number; y: number }[];
  aside: { id: number; x: number; y: number }[];
  /** The spells of the round just fought: what each does (fight.json `magic`), who cast it and
   * the foe it was cast at (0: none). */
  spells: { does: string; by: number; on: number }[];
  /** Each runner's way ahead, its first steps as tiles. */
  run: { id: number; x: number; y: number; way: [number, number][] }[];
  /** Blood: where, how many wounds the fight drew, and how faded, 0 fresh to 1 gone. */
  blood: { x: number; y: number; drops: number; age: number }[];
}
