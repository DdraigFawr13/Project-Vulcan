// A lean's small work place (6U Slice 3, V-276 q3, q4): once the town is a hamlet, each lean held
// plans its piece (a smoke rack by the water, a fulling floor by the pasture, a saw pit at the
// wood, a stone yard by the rock face) under the Build sheet's Houses row; once built, the lean's
// jobs go `quick` per cent quicker (state `quick:<job>`, read by band `scaled`).
import type { EntityRow, LeanKindDef } from '../core/index.ts';
import { furnitureOf, greenOf, livePastures, openNear, planWork } from '../build/index.ts';
import { raiseStock } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { nearestOf } from './land.ts';
import { heldLeans, leanDef } from './tables.ts';

const WHERE = {
  water: 'by the water',
  pasture: 'by the pasture',
  trees: 'at the edge of the wood',
  rock: 'by the rock face',
};

/** The spot to build `def`'s piece near: its ground nearest the green, else undefined. */
function groundOf(ctx: SystemContext, def: LeanKindDef): { x: number; y: number } | undefined {
  const { world, content } = ctx;
  const by = def.work.by;
  if (by === 'pasture') {
    const p = livePastures(world)[0];
    return p && { x: (p['x'] as number) + (p['w'] as number), y: (p['y'] as number) + 1 };
  }
  const reach = Math.max(def.opens.reach, 40);
  const i = nearestOf(world, content, by, reach);
  return i === undefined
    ? undefined
    : { x: i % world.map.width, y: Math.floor(i / world.map.width) };
}

/** Plans lean row `r`'s work place, if the ground for it can be found; whether it did. */
function planPiece(ctx: SystemContext, r: EntityRow): boolean {
  const { world, content } = ctx;
  const def = leanDef(content, r['kind'] as string)!;
  const near = groundOf(ctx, def);
  const taken = new Set(furnitureOf(world).map((f) => `${f['x']},${f['y']}`));
  const green = greenOf(world);
  const at = near && openNear(ctx, near, def.work.near, green, (x, y) => !taken.has(`${x},${y}`));
  if (!at) return false;
  const why = `the valley leans to ${def.name}`;
  const line = planWork(
    ctx,
    def.work.kind,
    at,
    { where: WHERE[def.work.by], why, strain: content.leans.strain },
    [r['line'] as number],
  );
  const piece = furnitureOf(world).find((f) => f['line'] === line);
  r['piece'] = piece?.id ?? 0;
  const kind = content.buildings.furniture.kinds.find((k) => k.id === def.work.kind)!;
  raiseStock(ctx, kind.material ?? content.buildings.furniture.material, kind.name, line);
  return true;
}

/** Daily: plans the work places of leans held once the town is a hamlet, and sets each built
 * one's quicker jobs. */
export function leanWorks(ctx: SystemContext, month: boolean): void {
  const { world, content, state } = ctx;
  const hamlet = (world.systems['town']?.['stage'] ?? 0) >= 1;
  const quick: Record<string, number> = {};
  for (const r of heldLeans(world)) {
    const piece = furnitureOf(world).find((f) => f.id === r['piece']);
    // Planned once the town is a hamlet, looked for again monthly if no ground was found or the
    // piece is gone; never for a failing lean.
    if (!piece) {
      r['piece'] = 0;
      if (hamlet && r['state'] !== 'failing' && (month || !r['tried'])) {
        r['tried'] = 1;
        planPiece(ctx, r);
      }
      continue;
    }
    const def = leanDef(content, r['kind'] as string)!;
    if (piece?.['state'] === 'built' && r['state'] !== 'failing')
      for (const job of def.work.jobs) quick[`quick:${job}`] = def.work.quick;
  }
  for (const key of Object.keys(state)) if (key.startsWith('quick:')) delete state[key];
  Object.assign(state, quick);
}
