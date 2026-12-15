// Marks on the land (6E Slice 7, V-327): the gibbet and the carved stones this module owns. Graves,
// cairns and ruins are other systems' rows, read here as data (`marksOf`).
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import type { Schemas } from '../entity/index.ts';
import { freeTile } from '../goods/index.ts';

export const MARKS_TABLES: Schemas = {
  /** A gibbet on the green: who hangs there, its tile, the hanging's line and tick, the line they
   * were cut down with a season on (0 while they hang) and the line it came down a year after (0
   * while it stands). */
  gibbet: {
    ...{ person: 'entity', x: 'int', y: 'int', line: 'event', hung: 'int' },
    ...{ down: 'event', fell: 'event' },
  },
  /** A carved stone: the story carved, its tile, the line it was carved with and the year. */
  stone: { story: 'entity', x: 'int', y: 'int', line: 'event', year: 'count' },
  /** The stocks (6E Slice 8): their tile, the line they were set up with, the tick and sentence
   * line they were last used for, and the line they came down with (0 while they stand). */
  stocks: { x: 'int', y: 'int', line: 'event', used: 'int', last: 'event', fell: 'event' },
};

export const gibbetsOf = (world: WorldState): EntityRow[] => world.entities['gibbet'] ?? [];
export const stonesOf = (world: WorldState): EntityRow[] => world.entities['stone'] ?? [];
export const stocksOf = (world: WorldState): EntityRow[] => world.entities['stocks'] ?? [];

/** The first free dry tile in rings `from` to `to` round the green, off every standing gibbet,
 * stocks and stone (two marks never share a tile). */
export function besideGreen(
  world: WorldState,
  content: EngineContent,
  from: number,
  to: number,
): { x: number; y: number } | undefined {
  const g = greenOf(world);
  const taken = new Set(
    [
      ...stonesOf(world),
      ...[...gibbetsOf(world), ...stocksOf(world)].filter((r) => !r['fell']),
    ].map((r) => `${r['x']},${r['y']}`),
  );
  for (let r = from; r < to; r += 1)
    for (let dy = -r; dy <= r; dy += 1)
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = g.x + dx;
        const y = g.y + dy;
        if (!taken.has(`${x},${y}`) && freeTile(world, content, x, y)) return { x, y };
      }
  return undefined;
}
