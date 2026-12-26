// The rows of fires that spread (P8 Slice 6, V-383) and the reads others make of them.
import type { EntityRow, WorldState } from '../core/index.ts';
import { houseAt, isBurnt } from '../build/index.ts';
import { tableOf, type Schemas } from '../entity/index.ts';

export const BLAZE_TABLES: Schemas = {
  /** One fire: how it began (`hearth`, `forge`, `oven`, `lightning`, `torch`), its first line, the
   * house it began at and whose spark it was (0: nobody's); `state` `burning` or `out`; the
   * lines of the cry and the bell (0 until then) and the defence bell answered (`ring`, 0 none); the
   * water it is fought from (`wx`, `wy`, -1 none); buckets thrown, in hundredths. */
  blaze: {
    ...{ kind: 'text', line: 'event', at: 'int', house: 'entity', by: 'entity', state: 'text' },
    ...{ cry: 'event', bell: 'event', ring: 'event', wx: 'int', wy: 'int', buckets: 'count' },
    ...{ fought: 'ints', out: 'event' },
  },
  /** A thing on fire: `what` (`roof`, `walls`, `rick`, `pile`) of row `ref`, its place, its row in
   * the fire table (`burn`), when it caught, buckets thrown on it (hundredths) and how it `ended`
   * ('' while it burns, `burned`, `quenched`); `goods` lost with it; `line` the line it caught by. */
  burning: {
    ...{ blaze: 'entity', what: 'text', ref: 'entity', x: 'int', y: 'int', w: 'int', h: 'int' },
    ...{ burn: 'text', at: 'int', wet: 'count', ended: 'text', goods: 'count', line: 'event' },
  },
  /** One who answers a fire: `role` `line` (at x, y in the water line, their `place` in it) or
   * `rescue` (going in for `who`). */
  bucket: {
    ...{ blaze: 'entity', person: 'entity', role: 'text', x: 'int', y: 'int', who: 'entity' },
  },
  /** A house row burnt out: not slept in until its walls and roof stand again (build isBurnt). */
  burnt: { house: 'entity', line: 'event', at: 'int' },
};

/** The fire burning now, if any (one at a time: a second spark joins the first's row). */
export const blazeNow = (world: WorldState): EntityRow | undefined =>
  (world.entities['blaze'] ?? []).find((b) => b['state'] === 'burning');

/** What still burns, of every fire. */
export const burningNow = (world: WorldState): EntityRow[] =>
  tableOf(world, 'burning').filter((b) => b['ended'] === '');

/** The one answering a fire that `person` is, if they are. */
export const bucketOf = (world: WorldState, person: number): EntityRow | undefined =>
  (world.entities['bucket'] ?? []).find((b) => b['person'] === person);

/** Whether `person` is on the way into a burning house for someone. */
export const fetching = (world: WorldState, person: number): boolean =>
  bucketOf(world, person)?.['role'] === 'rescue';

/** Whether piece `at` stands in a house that burns now or has burned out. */
export function inFire(world: WorldState, at: EntityRow): boolean {
  const h = at['z'] === 0 && houseAt(world, at['x'] as number, at['y'] as number);
  if (!h) return false;
  return isBurnt(world, h.id) || burningNow(world).some((t) => t['ref'] === h.id);
}
