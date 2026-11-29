// The pound (6D Slice 5 part B, V-255, mock-up q3): beasts stray from a flock left out a night
// (flock strays.ts), each a row of the strain `strays` (`of` the pasture). Once a pasture's strays
// pass the line in its days, a pound is wanted by that pasture's gate (furniture `owner` the
// pasture), where a caught stray is shut until dawn, so it eats less of the crop.
import { TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { raiseStock } from '../goods/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { furnitureOf, piecesOf } from './furniture.ts';
import { livePastures } from './pasturerows.ts';
import { feltOf, openNear, planWork, strainDef, strainRows } from './strains.ts';

export const POUND = 'pound';

/** The built pound by pasture `pasture`, if any. */
export const poundOf = (world: WorldState, pasture: number): EntityRow | undefined =>
  piecesOf(world, POUND).find((f) => f['owner'] === pasture);

/** Hourly, once a day: a pound by the pasture whose beasts strayed past the line. */
export function planPound(ctx: SystemContext, green: Spot): void {
  const { world, content, state } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['poundDay'] === day + 1) return;
  state['poundDay'] = day + 1;
  const def = strainDef(content, 'strays');
  const rows = strainRows(world, content, 'strays');
  const planned = new Set(
    furnitureOf(world)
      .filter((f) => f['kind'] === POUND)
      .map((f) => f['owner'] as number),
  );
  const w = world.map.width;
  for (const pasture of livePastures(world)) {
    if (planned.has(pasture.id)) continue;
    const mine = rows.filter((r) => r['of'] === pasture.id);
    const n = mine.reduce((t, r) => t + (r['n'] as number), 0);
    if (n < def.line) continue;
    const gate = pasture['gate'] as number;
    const at = openNear(
      ctx,
      { x: gate % w, y: Math.floor(gate / w) },
      content.town.strains.strays.near,
      green,
    );
    if (!at) continue;
    const line = planWork(
      ctx,
      POUND,
      { ...at, owner: pasture.id },
      {
        where: 'by the pasture gate',
        why: feltOf(content, 'strays', { n }),
        strain: def.name,
      },
      mine.slice(-3).map((r) => r['line'] as number),
    );
    const kind = content.buildings.furniture.kinds.find((k) => k.id === POUND)!;
    raiseStock(ctx, kind.material ?? content.buildings.furniture.material, kind.name, line);
  }
}
