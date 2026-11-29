// Slops and cesspits (6D Slice 5, V-255, mock-up q4): a home's slops go out of its door, so
// water within `strains.slops.near` tiles of its walls is foul (care foul.ts) until a cesspit is
// built behind it. A flux taken from such water is a row of the strain `slops` (`of` the bout,
// at the water); once the bouts that have shown pass `slops`'s line in its days, a cesspit is
// wanted behind every home near that water that has none (`build.workWanted`, citing the bout).
// Cesspits are dug and lined with stone by builders; nothing is carried, so no walking is added.
import {
  TICKS_PER_DAY,
  WATER,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { raiseStock } from '../goods/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { householdOf } from './beds.ts';
import { DRAIN } from './drain.ts';
import { furnitureOf, piecesOf } from './furniture.ts';
import { whoseOf } from './homes.ts';
import { housesOf, rectOf } from './site.ts';
import { feltOf, openNear, planWork, strainDef, strainRows } from './strains.ts';

export const CESSPIT = 'cesspit';

/** Tiles from (x, y) to the nearest tile of house `h`'s footprint. */
function toWalls(h: EntityRow, x: number, y: number): number {
  const r = rectOf(h);
  const dx = Math.max(r.x - x, 0, x - (r.x + r.w - 1));
  const dy = Math.max(r.y - y, 0, y - (r.y + r.h - 1));
  return Math.max(dx, dy);
}

/** The built homes whose walls are within `strains.slops.near` tiles of (x, y). */
function homesBy(world: WorldState, content: EngineContent, x: number, y: number): EntityRow[] {
  const n = content.town.strains.slops.near;
  return housesOf(world).filter(
    (h) => !h['of'] && h['state'] === 'built' && h['owner'] && !h['inn'] && toWalls(h, x, y) <= n,
  );
}

/** The home whose slops foul water tile (x, y): one near it with no cesspit built. */
export function sloppedBy(
  world: WorldState,
  content: EngineContent,
  x: number,
  y: number,
): EntityRow | undefined {
  // Once the drain stands every home's slops run down it (drain.ts).
  if (piecesOf(world, DRAIN).length) return undefined;
  const pits = new Set(piecesOf(world, CESSPIT).map((f) => f['owner'] as number));
  return homesBy(world, content, x, y).find((h) => !pits.has(h.id));
}

/** The middle of the wall away from the door, a tile out: where a cesspit is dug. */
function behind(world: WorldState, h: EntityRow): { x: number; y: number } {
  const r = rectOf(h);
  const w = world.map.width;
  const [dx, dy] = [(h['door'] as number) % w, Math.floor((h['door'] as number) / w)];
  const [mx, my] = [r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2)];
  if (dy === r.y) return { x: mx, y: r.y + r.h };
  if (dy === r.y + r.h - 1) return { x: mx, y: r.y - 1 };
  if (dx === r.x) return { x: r.x + r.w, y: my };
  return { x: r.x - 1, y: my };
}

/** Hourly, once a day: cesspits behind the homes whose slops gave someone the flux. */
export function planCesspits(ctx: SystemContext, green: Spot): void {
  const { world, content, state } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['pitDay'] === day + 1) return;
  state['pitDay'] = day + 1;
  const def = strainDef(content, 'slops');
  const bouts = world.entities['ill'] ?? [];
  const shown = strainRows(world, content, 'slops')
    .map((r) => ({ r, bout: bouts.find((b) => b.id === r['of']) }))
    .filter((s) => s.bout && (s.bout['line'] as number) > 0);
  if (shown.length < def.line) return;
  const planned = new Set(
    furnitureOf(world)
      .filter((f) => f['kind'] === CESSPIT)
      .map((f) => f['owner'] as number),
  );
  const kind = content.buildings.furniture.kinds.find((k) => k.id === CESSPIT)!;
  for (const { r, bout } of shown) {
    const [x, y] = [r['x'] as number, r['y'] as number];
    const person = (world.entities['person'] ?? []).find((p) => p.id === bout!['person']);
    const water = WATER[world.map.water[y * world.map.width + x] ?? 0] || 'water';
    for (const h of homesBy(world, content, x, y)) {
      if (planned.has(h.id)) continue;
      const at = openNear(ctx, behind(world, h), 3, green);
      if (!at) continue;
      planned.add(h.id);
      const whose = whoseOf(world, householdOf(world, h['owner'] as number));
      const why = feltOf(content, 'slops', {
        who: (person?.['name'] as string) ?? '',
        water,
        whose,
      });
      const words = { where: `behind ${whose} home`, why, strain: def.name };
      const line = planWork(ctx, CESSPIT, { ...at, owner: h.id }, words, [bout!['line'] as number]);
      raiseStock(ctx, kind.material ?? content.buildings.furniture.material, kind.name, line);
    }
  }
}
