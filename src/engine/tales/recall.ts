// A mark on the land brings a tale back (6E Slice 7, V-327 q5): someone who holds the story holds
// it fresh again (its `day` is today, so it is not forgotten); someone who does not learns it at its
// truth from the mark itself (teller 0), citing the mark's line.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { addEntity, tableOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { taleDef } from './tables.ts';

/** `person` recalls `story` at a mark (line `line`); the level they hold it at, or -1. */
export function recall(ctx: SystemContext, person: number, story: EntityRow, line: number): number {
  const { world, content } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const held = tableOf(world, 'tale').find(
    (t) => t['person'] === person && t['story'] === story.id,
  );
  if (held) {
    held['day'] = day;
    return held['level'] as number;
  }
  const def = taleDef(content, story['tale'] as string);
  if (!def) return -1;
  const row = { person, story: story.id, level: def.truth, teller: 0, line, heard: day, day };
  addEntity(world, 'tale', row);
  return def.truth;
}
