// Veins shown by digging (V-215): a vein nobody knew of on its level, shown the first time a dug
// tile lies beside it, with one line.
import type { EntityRow } from '../core/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The veins round a dug tile that nobody knew of on its level (V-215): none of their tiles was
 * known there before. */
export function darkVeins(ctx: SystemContext, at: Spot): number[] {
  const map = ctx.world.map;
  const layer = at.z > 0 ? map.levels[at.z - 1] : undefined;
  if (!layer) return [];
  const near = new Set<number>();
  for (let dy = -1; dy <= 1; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      const [x, y] = [at.x + dx, at.y + dy];
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      const i = y * map.width + x;
      if (layer.features[i] && !layer.known[i]) near.add(layer.features[i]!);
    }
  if (!near.size) return [];
  for (let i = 0; i < layer.features.length; i += 1)
    if (layer.known[i] && near.has(layer.features[i]!)) near.delete(layer.features[i]!);
  return [...near];
}

/** A vein shown for the first time on its level by digging beside it: one line. */
export function veinShown(
  ctx: SystemContext,
  p: EntityRow,
  f: number,
  z: number,
  line: number,
): void {
  const def = ctx.content.features[f - 1]!;
  ctx.emit('mine.veinShown', {
    causes: [line],
    actors: [p.id],
    data: { name: p['name'] as string, metal: def.id, what: def.name, level: z },
  });
}
