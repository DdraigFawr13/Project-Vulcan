// The hungry stone's luck (P7 Slice 7 part 4, V-354 q5), read as data from engine rite's
// `blessing` table so build and the flock need not import it: a field row blessed for the sowing
// it was given in (`sown`), and lambs owed a flock at a year's lambing.
import type { EntityRow, WorldState } from '../core/index.ts';

const blessings = (world: WorldState): EntityRow[] => world.entities['blessing'] ?? [];

/** Whether tile `tile` of field row `f` is blessed for its present sowing. */
export const rowBlessed = (world: WorldState, f: EntityRow, tile: number): boolean =>
  blessings(world).some(
    (b) =>
      b['kind'] === 'row' &&
      b['of'] === f.id &&
      b['sown'] === f['sown'] &&
      (b['tiles'] as number[]).includes(tile),
  );

/** The lambs owed flock row `flock.id` at year `year`'s lambing. */
export const lambsBlessed = (world: WorldState, flock: number, year: number): number =>
  blessings(world).filter((b) => b['kind'] === 'lamb' && b['of'] === flock && b['year'] === year)
    .length;

/** The lines of the luck behind field row `f`'s present sowing, for its harvest's causes (P7 S9,
 * V-364: a harvest the stone raised cites it). */
export const rowBlessings = (world: WorldState, f: EntityRow): number[] =>
  blessings(world)
    .filter((b) => b['kind'] === 'row' && b['of'] === f.id && b['sown'] === f['sown'])
    .map((b) => b['line'] as number);

/** The lines of the lambs owed flock row `flock` at year `year`'s lambing, for its lambing lines. */
export const lambBlessings = (world: WorldState, flock: number, year: number): number[] =>
  blessings(world)
    .filter((b) => b['kind'] === 'lamb' && b['of'] === flock && b['year'] === year)
    .map((b) => b['line'] as number);
