// Who works far out, packed for days (V-231, 6D Slice 2): read by the trip round (afield.ts) and
// the bite taken along (bite.ts).
import type { EntityRow } from '../core/index.ts';
import { yardsOf } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** Whether `p` works far out as a miner does (V-231): a miner, or a potter or lime burner at a
 * clay or lime yard's kiln (6D Slice 2). */
export function farWorker(ctx: SystemContext, p: EntityRow): boolean {
  const { content, world } = ctx;
  if (p['job'] === content.work.mine.job) return true;
  const lime = p['job'] === content.buildings.masonry.lime.job;
  if (p['job'] !== content.work.potter.job && !(lime && p['make'] === 'burn')) return false;
  return yardsOf(world).some((y) => y['station'] && y['station'] === p['plan']);
}
