// Find water (P7 Slice 7, V-354 defaults; moved here from Slice 3): a taught Gifted of water,
// awake above ground, casts it once for a well the valley has planned, or for one run dry in a
// drought. The well's water is found deep: it never runs dry again (build `welldry.ts`), one dry
// now gives water at once, and its page names who found it (build `foundWell`).
import { ofKind } from '../entity/index.ts';
import type { EntityRow } from '../core/index.ts';
import { findWell, foundOf, WELL, wellsOf } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Target } from './cast.ts';

/** The well that wants its water found: a planned one first, else one run dry; with the line
 * that asks for it (the plan's, or the drought's on it). */
function wellToFind(ctx: SystemContext): { well: EntityRow; cite: number } | undefined {
  const { world } = ctx;
  const plan = ofKind(world, 'furniture', WELL)
    .filter((f) => f['state'] === 'plan' && !foundOf(world, f.id))
    .sort((a, b) => a.id - b.id)[0];
  if (plan) return { well: plan, cite: plan['line'] as number };
  for (const d of [...(world.entities['dryWell'] ?? [])].sort((a, b) => a.id - b.id)) {
    const well = wellsOf(world).find((w) => w.id === d['well']);
    if (well && !foundOf(world, well.id)) return { well, cite: d['line'] as number };
  }
  return undefined;
}

/** Find water: a well planned or run dry gets water that will not fail. */
export function findTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  if (p['z'] !== 0 || p['doing'] === 'sleep') return undefined;
  const want = wellToFind(ctx);
  if (!want) return undefined;
  const { well, cite } = want;
  return {
    run: () => {
      findWell(ctx.world, well, p.id, cite);
      const where = `at ${well['x'] as number}, ${well['y'] as number}`;
      return (ctx.content.gift.cast.words['find'] ?? '').replace('{where}', where);
    },
    cite: cite || (p['took'] as number),
    tell: true,
  };
}
