// The flood tables and line ids that system.ts spreads while it loads (`tables`, `emits`). Kept
// in a file that imports nothing at run time, because floodline.ts and banks.ts sit in import
// cycles through needs and the build index: a value read from them while modules load can be
// read before it is set (the worker's TDZ error in PR #294's first browser run).
import type { Schemas } from '../entity/index.ts';

export const FLOOD_TABLES: Schemas = {
  /** A house row water stands in (floodhomes.ts): the days it has, and the line saying so. */
  flooded: { house: 'entity', days: 'count', line: 'event' },
  /** A flood that topped: its `weather.floodTop` line, cm it stood over the banks, its year. */
  floodMark: { line: 'event', over: 'int', year: 'int' },
  /** A flood bank (banks.ts): its tiles, the cm over the river's banks it holds to, `state`
   * `plan`, `built` or `broken` (plans again), the line that wanted it and the line it was laid. */
  bank: { tiles: 'ints', height: 'int', state: 'text', line: 'event', laid: 'event' },
  /** A well a flood stood over (foulwell.ts), foul until cleaned, and the line that said so. */
  foulWell: { well: 'entity', line: 'event' },
};

/** The lines of 6F Slice 3's build side (floodline.ts, bridgelost.ts, banks.ts, stonebridge.ts, foulwell.ts). */
export const FLOOD_LINES = [
  'build.floodAbove',
  'build.floodBelow',
  'build.bridgeLost',
  'build.bankWanted',
  'build.bankLaid',
  'build.bankBroke',
  'build.stoneWanted',
  'build.wellFoul',
  'build.wellCleaned',
];
