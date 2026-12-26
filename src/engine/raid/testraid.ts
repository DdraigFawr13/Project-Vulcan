// Test mode only (V-041: a direct order, refused outside test mode): a hostile neighbour's raid
// begun at once for the screens' check (P8 Slice 5), since a real one waits a year or more on the
// storyteller. The first neighbour with a feud or war on its record, else any hostile one, comes as
// it would for a drawn threat. Nothing else of the world is touched.
import { addEntity, tableOf } from '../entity/index.ts';
import { hostileOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { begin } from './take.ts';

export function showRaid(ctx: SystemContext, line: number): void {
  const { world, content } = ctx;
  const hostile = hostileOf(world.seed, content);
  const h = hostile.find((x) => content.raids.warlike.includes(x.kind)) ?? hostile[0];
  if (!h) return;
  const id = addEntity(world, 'threat', {
    ...{ kind: 'raid', neighbour: h.neighbour, reason: h.kind, record: h.line },
    ...{ line, at: world.tick, state: 'taken' },
  });
  begin(
    ctx,
    tableOf(world, 'threat').find((t) => t.id === id)!,
  );
}
