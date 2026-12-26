// The deepest level (P8 Slice 7, V-434 q4): silver and gold show in no rock face, so nobody looks
// for a seam of them. While their Stores row is short and no shaft goes that deep, the miners sink
// the colony's deepest mine on down to them and search from its foot (search.ts).
import type { EntityRow } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { stockOf } from '../goods/index.ts';
import { greenOf } from '../build/index.ts';
import { reachFrom } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fill, isAdit, plateOf, shaftsOf } from './shafts.ts';

/** The mine to sink on from: the deepest shaft or adit sunk whose foot can be reached, the first
 * made at a tie. A cellar's stair is no mine. */
function deepest(ctx: SystemContext): EntityRow | undefined {
  const { world, content } = ctx;
  const reach = reachFrom(content, world.map, greenOf(world));
  return shaftsOf(world)
    .filter(
      (s) =>
        ['done', 'spent'].includes(s['state'] as string) &&
        content.features.some((f) => f.id === s['metal']) &&
        reach({ x: s['x'] as number, y: s['y'] as number, z: s['to'] as number }),
    )
    .reduce<EntityRow | undefined>(
      (best, s) => (best && (best['to'] as number) >= (s['to'] as number) ? best : s),
      undefined,
    );
}

/** Plans the deepest mine sunk on to `metal`'s level, unless a shaft goes there already; with no
 * mine to sink from, says so once for each change of the plate. */
export function planDeeper(ctx: SystemContext, metal: string): void {
  const { world, content, state } = ctx;
  const to = content.features.find((f) => f.id === metal)!.vein!.level;
  if (shaftsOf(world).some((s) => s['to'] === to && s['state'] !== 'sent')) return;
  const plate = plateOf(content, metal);
  const line = (stockOf(world, plate)?.['line'] as number | undefined) ?? 0;
  const good = content.work.stock.find((s) => s.good === plate)!.name;
  const from = deepest(ctx);
  if (!from) {
    if (state['nomine'] !== line)
      ctx.emit('mine.noMine', { causes: line ? [line] : [], data: { good } });
    state['nomine'] = line;
    return;
  }
  const adit = isAdit(world, from.id);
  const data = {
    ...{ good, what: adit ? 'adit' : 'shaft', was: from['metal'] as string },
    ...{ from: from['to'] as number, level: to, x: from['x'] as number, y: from['y'] as number },
  };
  const planned = ctx.emit('mine.deepened', {
    causes: [line, from['line'] as number].filter((l) => l > 0),
    data,
  });
  const why = fill(content.work.mine.deepWhy, data);
  const shaft = addEntity(world, 'shaft', {
    ...{ x: from['x']!, y: from['y']!, metal, to, state: 'planned' },
    ...{ depth: from['to']!, sentBack: 1, line: planned, why },
  });
  if (adit) addEntity(world, 'adit', { shaft });
}
