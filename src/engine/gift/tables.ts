// The gift's table (P7 Slice 1, V-320): one row per person, made the hour they first count as one
// of the valley (born, founding or admitted). The person row is band's; the gift is kept apart.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const GIFT_TABLES: Schemas = {
  /** A person's gift: `tier` (tiers.json id, `none` for most), `school` ('' for none), `power`;
   * `why` `parent`, `spot`, `both` or '' (what raised the odds), the line that told it (`line`,
   * 0 for a gift nobody saw roll), `knacks` counted, `said` the season key of the last knack line
   * (0 for none yet), `hand` minutes of doubled work left at `handJob` (`shown` 1 once said),
   * `piece` 1 while the next
   * made piece is a step finer; `study` days read at the schoolroom, `studyDay` the last such day,
   * `book` the book last read. */
  gift: {
    ...{ person: 'entity', tier: 'text', school: 'text', power: 'int', why: 'text' },
    ...{ line: 'event', knacks: 'count', said: 'int', hand: 'count', handJob: 'text' },
    ...{ shown: 'int', piece: 'int', study: 'count', studyDay: 'int', book: 'int' },
  },
};

/** The gift row of person `id`, if the gift system has rolled one. */
export function giftOf(world: WorldState, id: number): EntityRow | undefined {
  return (world.entities['gift'] ?? []).find((g) => g['person'] === id);
}

/** A tier's place in tiers.json, -1 for none such. */
export const rankOf = (content: EngineContent, tier: string): number =>
  content.tiers.findIndex((t) => t.id === tier);

/** Whether a tier is `raised` or stronger ("Gifted or stronger"). */
export const isGifted = (content: EngineContent, tier: string): boolean =>
  rankOf(content, tier) >= rankOf(content, content.gift.raised);
