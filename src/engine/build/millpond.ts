// The mill's wheel and low water (6F Slice 4, V-291 q4): a mill whose wheel turns in a stream
// stands while the streams are down to pools in a drought (weather's `low`, V-289), with a line,
// unless it has a pond and leat dug and running (a `leat` row of the ditch system, read as data);
// a river mill never stands for low water. Ice stops any wheel (V-150). A wheel whose water the
// river left (6F Slice 7) stands for good: the mill is stranded, with a line (mill.ts).
import { WATER, type EntityRow, type WorldState } from '../core/index.ts';
import { recordOf } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { isFrozen } from '../weather/index.ts';
import { ditchesOf } from './landlaw.ts';

/** The mill's pond and leat, dug and not choked. */
export const pondOf = (world: WorldState, m: EntityRow): EntityRow | undefined =>
  ditchesOf(world).find(
    (d) => d['kind'] === 'leat' && d['mill'] === m.id && d['state'] === 'dug' && d['fed'],
  );

/** Whether the mill's wheel is on a stream. */
export const onStream = (world: WorldState, m: EntityRow): boolean =>
  world.map.water[m['wheel'] as number] === WATER.indexOf('stream');

/** Whether the wheel's water still runs (a stream or the river): the river may have moved off it
 * (6F Slice 7), leaving sand or a still pond. */
export const running = (world: WorldState, m: EntityRow): boolean => {
  const w = world.map.water[m['wheel'] as number];
  return w === WATER.indexOf('stream') || w === WATER.indexOf('river');
};

/** Why the wheel stands now: `still` (its water gone, for good), `ice`, `low`, or '' while it
 * turns. */
export function stoppedBy(world: WorldState, m: EntityRow): '' | 'still' | 'ice' | 'low' {
  if (!running(world, m)) return 'still';
  if (isFrozen(world.map, m['wheel'] as number)) return 'ice';
  const low = !!world.systems['weather']?.['low'];
  return low && onStream(world, m) && !pondOf(world, m) ? 'low' : '';
}

/** The wheel stands, with the line for why; returns it. */
export function standMill(ctx: SystemContext, m: EntityRow, why: 'ice' | 'low'): number {
  const { world } = ctx;
  const cause =
    why === 'ice'
      ? world.map.tileCauses[m['wheel'] as number]!
      : (world.systems['weather']?.['low'] ?? 0);
  return ctx.emit(why === 'ice' ? 'mill.stood' : 'mill.stoodLow', {
    causes: [cause, m['built'] as number].filter((l) => l > 0),
    data: {},
  });
}

/** The wheel turns again, with the line for what came back (the ice gone, or the stream). */
export function turnMill(ctx: SystemContext, m: EntityRow): void {
  const { world } = ctx;
  const low = recordOf(world, m['stood'] as number)?.type === 'mill.stoodLow';
  const cause = low ? 0 : world.map.tileCauses[m['wheel'] as number]!;
  const pond = low ? pondOf(world, m) : undefined;
  ctx.emit(low ? 'mill.runs' : 'mill.turns', {
    causes: [pond ? (pond['dugAt'] as number) : cause, m['stood'] as number].filter((l) => l > 0),
    data: low
      ? { why: pond ? 'its pond holds water though the stream is low' : 'the stream runs again' }
      : {},
  });
}
