// The Yesterday page (P2.9, 8U Slice 5): the day before in numbers, and what the store holds now.
// A pure read of the world.
import { content } from '../content/index.ts';
import {
  alive,
  clockAt,
  foodDays,
  foodGoneLine,
  TICKS_PER_DAY,
  yesterdayOf,
  type WorldState,
} from '../engine/index.ts';
import type { YesterdayView } from './protocol.ts';

/** Yesterday's page, or undefined on the first day. */
export function dawnView(world: WorldState): YesterdayView | undefined {
  const yesterday = yesterdayOf(world, content);
  if (!yesterday) return undefined;
  const { food, days } = foodDays(world, content, alive(world).length);
  const gone = food === 0 ? foodGoneLine(world) : 0;
  return {
    ...yesterday,
    year: clockAt(world.tick - TICKS_PER_DAY, content.calendar).year,
    food,
    days,
    ...(gone && { why: gone }),
  };
}
