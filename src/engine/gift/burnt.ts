// The burnt-out (P7 Slice 3, V-332 q4): a dark path on 6E's frame (callings.json `burnt-out`,
// engine dark), fed by the toll an overcast takes. Each overcast, gift.json `cast.burn` in 100 it
// leaves memory `cast.toll` (overcast.ts), which opens the path and steps it on. What its stages do
// to the gift is done here, read through entity `darkActs`: `dim` takes power while it holds
// (given back if they step back), `fizzle` fails casts now and then (cast.ts), `spent` takes the
// gift for good, with a line and the lifelong memory `cast.gone`. `worn` is needs' (sleep rests
// them less).
import { pronouns, type EntityRow } from '../core/index.ts';
import { darkActs, pathOf, personOf } from '../entity/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** A dimmed gift's power comes and goes with the stage. */
function dimmed(g: EntityRow, dim: number): void {
  const was = (g['dimmed'] as number) ?? 0;
  if (was > 0 === dim > 0) return;
  // Gives back what was taken, or takes up to `dim` (never below 0).
  const power = (g['power'] as number) + was;
  const taken = Math.min(power, dim);
  Object.assign(g, { power: power - taken, dimmed: taken });
}

/** The gift is gone: tier none, a line and a memory for life. */
function spend(ctx: SystemContext, g: EntityRow, p: EntityRow): void {
  const { content } = ctx;
  const school = (content.schools.find((s) => s.id === g['school'])?.name ?? '').toLowerCase();
  const path = pathOf(ctx.world, p.id);
  const what = (content.gift.cast.words['gone'] ?? '').replace('{them}', pronouns(p).them);
  const line = ctx.emit('gift.spent', {
    causes: [(path?.['line'] as number) || (g['overLine'] as number)].filter((l) => l > 0),
    actors: [p.id],
    data: { name: p['name'] as string, school, what },
  });
  Object.assign(g, { tier: 'none', power: 0, dimmed: 0, spentLine: line });
  addMemory(ctx, p.id, content.gift.cast.gone, line);
}

/** Each hour: what the burnt-out path's stage does to each Gifted on it. */
export function burntHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const gifts = world.entities['gift'] ?? [];
  const open = (world.entities['path'] ?? []).some(
    (r) => r['path'] === content.gift.cast.path && !r['ended'],
  );
  // A path ended while dimmed still gives the power back.
  if (!open && !gifts.some((g) => g['dimmed'])) return;
  for (const g of gifts) {
    if (g['spentLine'] || !g['over']) continue;
    const p = personOf(world, g['person'] as number);
    if (p?.['status'] !== 'alive') continue;
    const acts = darkActs(world, content, p.id);
    if (acts.spent) spend(ctx, g, p);
    else dimmed(g, acts.dim ?? 0);
  }
}
