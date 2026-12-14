// The flood tables and line ids that system.ts spreads while it loads (`tables`, `emits`), with
// 6F Slice 5's land works (level.ts, terrace.ts). Kept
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
  /** A plot being levelled (level.ts, 6F Slice 5): its footprint, the boulder tiles on it, `plan`
   * or `done`, the line that wanted it, the no-ground line it answers, the line it was levelled. */
  level: {
    ...{ x: 'int', y: 'int', w: 'int', h: 'int', rocks: 'ints', state: 'text' },
    ...{ line: 'event', cause: 'event', done: 'event' },
  },
  /** Terraces for a washed field (terrace.ts, 6F Slice 5): `plan` or `built`, the line that
   * wanted them, the line saying they wait for stone, and the line they were finished under. */
  terrace: { field: 'entity', state: 'text', line: 'event', waits: 'event', done: 'event' },
  /** A room cut into a deep rock face (rockcut.ts, 6F Slice 6): its footprint, its mouth's tile,
   * `for` (`store`, `home`), the row it is for, `plan` or `dug`, the line that planned it and the
   * line its last tile was dug under, the tick a tile was last dug (or it was planned); `sent` when
   * left or sent back before it was cut out. */
  cut: {
    ...{ x: 'int', y: 'int', w: 'int', h: 'int', mouth: 'int', for: 'text', of: 'entity' },
    ...{ state: 'text', line: 'event', dug: 'event', last: 'int' },
  },
};

/** The lines of 6F Slice 3's build side (floodline.ts, bridgelost.ts, banks.ts, stonebridge.ts, foulwell.ts). */
export const FLOOD_LINES = [
  'build.floodAbove',
  // 6F Slice 7 (rivertook.ts, mill.ts).
  'field.riverTook',
  'mill.stranded',
  'build.floodBelow',
  'build.bridgeLost',
  'build.bankWanted',
  'build.bankLaid',
  'build.bankBroke',
  'build.stoneWanted',
  'build.wellFoul',
  'build.wellCleaned',
  // 6F Slice 5 (level.ts, terrace.ts).
  ...['build.levelWanted', 'build.levelLeft', 'build.plotLevelled', 'field.washed'],
  ...['build.terraceWanted', 'build.terraceLeft', 'build.terraceWaits', 'build.terraced'],
  // 6F Slice 6 (rockcut.ts).
  'build.cutLeft',
];
