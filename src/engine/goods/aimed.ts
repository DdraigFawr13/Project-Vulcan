// What a season's aim asks of a stock beyond its plate (8P review fixes, V-428): an aim that asks so
// much a head (purpose.json `each`) can want more than Plenty keeps, so while it stands, and its plate
// is still where it set it, the valley gathers to the aim's own count, and the work cites the aim.
import { tableOf } from '../entity/index.ts';
import type { EngineContent, WorldState } from '../core/index.ts';

/** The count the aim taken asks of `good`, whose plate stands at `level`, and the aim's line; none
 * when no aim does. */
export function aimedOf(
  world: WorldState,
  content: EngineContent,
  good: string,
  level: unknown,
): { count: number; line: number } | undefined {
  const row = tableOf(world, 'aim').find((a) => a['state'] === 'taken');
  const def = row && content.purpose.aim.kinds.find((k) => k.id === row['kind']);
  if (!def?.each || def.good !== good) return undefined;
  const set = def.levers.some((l) => l.lever === 'stock' && l.id === good && l.to === level);
  return set ? { count: row!['of'] as number, line: row!['line'] as number } : undefined;
}
