// What a season's aim asks of a stock beyond its plate (8P review fixes, V-428): an aim that asks so
// much a head (purpose.json `each`) can want more than Plenty keeps, so while it stands, and its plate
// is still where it set it, the valley gathers to the aim's own count.
import { tableOf } from '../entity/index.ts';
import type { EngineContent, WorldState } from '../core/index.ts';

/** The count the aim taken asks of `good`, whose plate stands at `level`; 0 when none does. */
export function aimedOf(
  world: WorldState,
  content: EngineContent,
  good: string,
  level: unknown,
): number {
  const row = tableOf(world, 'aim').find((a) => a['state'] === 'taken');
  const def = row && content.purpose.aim.kinds.find((k) => k.id === row['kind']);
  if (!def?.each || def.good !== good) return 0;
  const set = def.levers.some((l) => l.lever === 'stock' && l.id === good && l.to === level);
  return set ? (row!['of'] as number) : 0;
}
