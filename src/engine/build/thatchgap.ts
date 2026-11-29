// The thatch gap (6D Slice 5 part B, V-255, mock-up q6): homes keep 2 tiles apart from Hamlet
// (streets.ts), but other buildings may stand a tile from a thatched roof. Daily, the pairs of
// built thatched buildings within a tile of each other are counted (`thatch`); once they reach its
// line the colony keeps every new building 2 tiles from any other (site.ts `crowded`, read from
// the build state's `thatchGap`), with one `build.thatchGap` line naming the pairs. Nothing is
// pulled down. Fire itself, and its buckets, come later (Phase 8).
import { TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { housesOf, rectOf } from './site.ts';
import { feltOf, strainDef } from './strains.ts';
import { gapOf } from './streets.ts';

/** Whether new buildings keep the wider gap (the line that set it, else 0). */
export const thatchGap = (world: WorldState): number => world.systems['build']?.['thatchGap'] ?? 0;

/** Built thatched buildings within a tile of each other, as pairs, the oldest first. */
export function thatchPairs(world: WorldState): [EntityRow, EntityRow][] {
  const roofs = housesOf(world).filter(
    (h) => !h['of'] && h['state'] === 'built' && h['roof'] === 'thatch',
  );
  const out: [EntityRow, EntityRow][] = [];
  for (let a = 0; a < roofs.length; a += 1)
    for (let b = a + 1; b < roofs.length; b += 1)
      if (gapOf(rectOf(roofs[a]!), rectOf(roofs[b]!)) <= 1) out.push([roofs[a]!, roofs[b]!]);
  return out;
}

/** Hourly, once a day until it holds: the wider gap once thatch beside thatch passes its line. */
export function checkThatchGap(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  if (state['thatchGap'] || world.tick % TICKS_PER_DAY !== 0) return;
  const pairs = thatchPairs(world);
  const def = strainDef(content, 'thatch');
  if (pairs.length < def.line) return;
  const last = pairs.at(-1)!;
  state['thatchGap'] = ctx.emit('build.thatchGap', {
    causes: last.map((h) => h['roofLine'] as number).filter((c) => c > 0),
    data: { why: feltOf(content, 'thatch', { n: pairs.length }), strain: def.name },
  });
}
