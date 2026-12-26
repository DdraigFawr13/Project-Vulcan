// Raiders on their feet (P8 Slice 5, V-381): from the camp, or by night from as near on the road
// home, to the store, and off down the road again when it is over. They walk the valley's own ways
// at a person's pace, seen on the map and by whoever is about; no lever moves them (V-041).
import type { EntityRow } from '../core/index.ts';
import { greenOf, openNear } from '../build/index.ts';
import { edgeSpot, stepAlong, walkTo } from '../band/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { raidersOf } from './tables.ts';

/** Raiders stand this many to a row, about the tile they make for. */
const ROW = 4;

/** An open tile for raider number `i` of a party about (x, y). */
export function placeNear(ctx: SystemContext, i: number, x: number, y: number): Spot {
  const c = { x: x + (i % ROW) - 1, y: y + Math.floor(i / ROW) - 1 };
  return openNear(ctx, c, 2, greenOf(ctx.world)) ?? { x, y, z: 0 };
}

/** Sets each raider still up walking in to `to`. */
export function walkIn(ctx: SystemContext, raid: EntityRow, to: Spot): void {
  raidersOf(ctx.world, raid).forEach((r, i) => {
    r['state'] = 'in';
    if (!walkTo(ctx, r, placeNear(ctx, i, to.x, to.y))) walkTo(ctx, r, to);
  });
}

/** One minute of coming in; true once nobody is still on the way. */
export function stepIn(ctx: SystemContext, raid: EntityRow): boolean {
  const coming = raidersOf(ctx.world, raid).filter((r) => r['state'] === 'in');
  for (const r of coming) stepAlong(ctx, r, false);
  return coming.every((r) => !(r['path'] as number[]).length);
}

/** Those of `raid` still up turn for home: down their road and out of the valley. */
export function walkOff(ctx: SystemContext, raid: EntityRow): void {
  const edge = edgeSpot(ctx.world, ctx.content, raid['dir'] as string);
  for (const r of raidersOf(ctx.world, raid)) {
    if (r['state'] !== 'in' && r['state'] !== 'camp') continue;
    r['state'] = edge && walkTo(ctx, r, edge) ? 'off' : 'gone';
  }
}

/** One minute of going home, for every raider on the road out. */
export function stepOff(ctx: SystemContext): void {
  for (const r of ctx.world.entities['raider'] ?? []) {
    if (r['state'] !== 'off') continue;
    stepAlong(ctx, r, false);
    if (!(r['path'] as number[]).length) r['state'] = 'gone';
  }
}
