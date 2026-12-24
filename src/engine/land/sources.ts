// What a scout looks for (6W Slice 4, V-205): the sources of a scouted good on a surface tile.
import { inAreas, type Area } from '../map/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** One of `work.scout.goods`: the good, the feature kinds that give it, and its words. */
export type Good = SystemContext['content']['work']['scout']['goods'][number];

/** What the known sources of `def`'s good in `areas` give, each tile counted once. */
export function knownSources(ctx: SystemContext, def: Good, areas: readonly Area[]): number {
  const { known, features, width, height } = ctx.world.map;
  const gives = [
    0,
    ...ctx.content.features.map((f) => (def.kinds.includes(f.kind) ? f.amount : 0)),
  ];
  let sum = 0;
  areas.forEach(([cx, cy, r], k) => {
    const last = Math.min(width - 1, cx + r);
    for (let y = Math.max(0, cy - r); y <= Math.min(height - 1, cy + r); y += 1)
      for (let x = Math.max(0, cx - r); x <= last; x += 1) {
        const i = y * width + x;
        const n = gives[features[i]!]!;
        if (n && known[i] === 1 && !inAreas(areas, x, y, k)) sum += n;
      }
  });
  return sum;
}

/** Whether surface tile `i` holds a source of `def`'s good, and how much it gives. */
export function sourceAt(ctx: SystemContext, def: Good, i: number): number {
  const f = ctx.world.map.features[i]!;
  const feature = f ? ctx.content.features[f - 1] : undefined;
  return feature && def.kinds.includes(feature.kind) ? feature.amount : 0;
}
