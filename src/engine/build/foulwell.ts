// Foul wells (6F Slice 3 part 2, V-287's defaults): a well a flood stands over is fouled
// (`build.wellFoul`, citing the flood) and a drink from it is a foul drink (care `foul.ts`, words
// `living.foul.how`) until someone able to build cleans it out for `living.foul.minutes` (crafts
// `wellclean.ts`, `build.wellCleaned`). Table `foulWell` (floodrows.ts) holds the fouled ones.
import { TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { wellsOf } from './well.ts';

/** The fouled wells' rows, oldest first. */
export const foulWells = (world: WorldState): EntityRow[] => world.entities['foulWell'] ?? [];

/** The `foulWell` row of the well standing at (x, y), if it is fouled. */
export function foulWellAt(world: WorldState, x: number, y: number): EntityRow | undefined {
  const well = wellsOf(world).find((w) => w['x'] === x && w['y'] === y);
  return well && foulWells(world).find((r) => r['well'] === well.id);
}

/** The well a `foulWell` row names, if it still stands. */
export const wellOfFoul = (world: WorldState, row: EntityRow): EntityRow | undefined =>
  wellsOf(world).find((w) => w.id === row['well']);

/** Daily: each well the flood stands over now is fouled, once until cleaned. */
export function foulWellsDaily(ctx: SystemContext): void {
  const { world } = ctx;
  if (world.tick % TICKS_PER_DAY) return;
  const map = world.map;
  const flood = (world.systems['weather']?.['floodLine'] as number) || 0;
  const fouled = new Set(foulWells(world).map((r) => r['well']));
  for (const w of wellsOf(world)) {
    const [x, y] = [w['x'] as number, w['y'] as number];
    if (fouled.has(w.id) || !map.wet[y * map.width + x]) continue;
    const line = ctx.emit('build.wellFoul', { causes: flood ? [flood] : [], data: { x, y } });
    addEntity(world, 'foulWell', { well: w.id, line });
  }
}

/** `p` has cleaned the fouled well of `row` out: its water is sweet again. */
export function wellCleaned(ctx: SystemContext, row: EntityRow, p: EntityRow): void {
  const well = wellOfFoul(ctx.world, row);
  ctx.emit('build.wellCleaned', {
    causes: [p['took'] as number, row['line'] as number].filter((l) => l > 0),
    actors: [p.id],
    data: {
      name: p['name'] as string,
      x: (well?.['x'] as number) ?? 0,
      y: (well?.['y'] as number) ?? 0,
    },
  });
  removeEntity(ctx.world, 'foulWell', row.id);
}
