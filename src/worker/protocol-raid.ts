// The wire shapes of a raid on screen (P8 Slice 5, V-381 q5): the raiders and their camp on the map,
// and each neighbour's raids for the Region sheet. Every word is the worker's (GAME-02). The page a
// tap opens has the reeve's shape (`ReevePage`).

/** One raider on the map: which raid, where, their people, and whether they lie hurt. */
export interface RaiderView {
  id: number;
  raid: number;
  x: number;
  y: number;
  z: number;
  race: string;
  sex: 'm' | 'f';
  down: boolean;
  /** Come armed (a feud or war), not hungry with a sack. */
  armed: boolean;
}

/** A camp on the road home, its name on the map. */
export interface CampView {
  raid: number;
  x: number;
  y: number;
  name: string;
}

export interface RaidView {
  folk: RaiderView[];
  camps: CampView[];
}

/** A neighbour's raids on the valley, for its line on the Region sheet. */
export interface RaidedView {
  place: string;
  text: string;
  why: number;
}
