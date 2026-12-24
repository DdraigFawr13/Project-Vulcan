// A lean's small work place (6U Slice 3, V-276 q3, q4; Slice 4, V-279 q3): once the town is a
// hamlet, each lean held plans its piece (a smoke rack by the water, a fulling floor by the
// pasture, a saw pit at the wood, a stone yard by the rock face, an ore floor or a salt shed by its
// shaft, a drying rack by the green, a ring of stones at the holy spring) under the Build sheet's
// Houses row; once built, the lean's jobs go `quick` per cent quicker (state `quick:<job>`, read
// by band `scaled`).
import { entityOf } from '../entity/index.ts';
import type { EntityRow, LeanKindDef } from '../core/index.ts';
import { furnitureOf, greenOf, livePastures, openNear, planWork } from '../build/index.ts';
import { raiseStock } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { holySpring } from './finds.ts';
import { nearestOf } from './land.ts';
import { heldLeans, leanDef } from './tables.ts';
import { yearCount } from './tally.ts';

const WHERE = {
  water: 'by the water',
  pasture: 'by the pasture',
  trees: 'at the edge of the wood',
  rock: 'by the rock face',
  shaft: 'by the shaft',
  green: 'by the green',
  spring: 'at the holy spring',
};

/** How far past what is wanted the miners dig for held lean `r` (V-279; state `dig:<vein>`, read
 * by mine `oreShort` and `saltShort` and land's quarrying): its `dig`, and while this year's count
 * of a dug lean is under its bar, the bar besides, so the stock alone never stops the digging.
 * Kept while failing for making too little (`under`): the digging is how it comes back. */
function digOf(ctx: SystemContext, r: EntityRow, def: LeanKindDef): number {
  if (!def.dig || (r['state'] === 'failing' && r['cause'] !== 'under')) return 0;
  const short =
    def.known.count.startsWith('made:') && yearCount(ctx.world, ctx.content, r).got < def.known.bar;
  return def.dig + (short ? def.known.bar : 0);
}

/** The `dig:<vein>` state of every held lean that digs. */
function digsOf(ctx: SystemContext): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of heldLeans(ctx.world)) {
    const def = leanDef(ctx.content, r['kind'] as string)!;
    const dig = digOf(ctx, r, def);
    if (dig) out[`dig:${(r['what'] as string) || def.id}`] = dig;
  }
  return out;
}

/** The live shaft (not sent back or spent) of `metal`, the mine's rows read as data. */
const shaftOf = (ctx: SystemContext, metal: string): EntityRow | undefined =>
  (ctx.world.entities['shaft'] ?? []).find(
    (s) => s['metal'] === metal && s['state'] !== 'sent' && s['state'] !== 'spent',
  );

/** The spot to build lean `r`'s piece near: its ground nearest the green (part 2: the shaft of
 * its ore or salt, the green, the holy spring), else undefined. */
function groundOf(
  ctx: SystemContext,
  def: LeanKindDef,
  r: EntityRow,
): { x: number; y: number } | undefined {
  const { world, content } = ctx;
  const by = def.work.by;
  if (by === 'shaft') {
    const s = shaftOf(ctx, (r['what'] as string) || def.id);
    return s && { x: s['x'] as number, y: s['y'] as number };
  }
  if (by === 'green') return greenOf(world);
  if (by === 'spring') return holySpring(world, content);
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
  const near = groundOf(ctx, def, r);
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
    const piece = entityOf(world, 'furniture', r['piece'] as number);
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
    if (piece['state'] === 'built' && r['state'] !== 'failing')
      for (const job of def.work.jobs) quick[`quick:${job}`] = def.work.quick;
  }
  Object.assign(quick, digsOf(ctx));
  for (const key of Object.keys(state))
    if (key.startsWith('quick:') || key.startsWith('dig:')) delete state[key];
  Object.assign(state, quick);
}
