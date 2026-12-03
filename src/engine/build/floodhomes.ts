// Homes under flood water (6F Slice 1, V-275, mock-up q5; spec form q6): the first day water
// stands inside a house's walls it gets a line, and its sleepers sleep on a dry floor elsewhere
// until it drains (people `mind.ts`, `beds.ts` `bedSpot` never offers a wet floor). Walls of a
// soft material (`seasons.river.soft`: clay and wattle) that stand under water `fallDays` days
// fall, with a line, and are plans again for the builders; timber and stone stand. The water is
// the weather's (`map.wet`).
import type { EntityRow } from '../core/index.ts';
import { addEntity, entityOf, removeEntity, tableOf, type Schemas } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { mainOf } from './beds.ts';
import { FLOODLINE_TABLES } from './floodline.ts';
import { BANK_TABLES } from './banks.ts';
import { sizeOf } from './houses.ts';
import { fallPlan, planPart, plansOf } from './plans.ts';
import { housesOf, rectOf } from './site.ts';

export const FLOOD_TABLES: Schemas = {
  /** A house row water stands in: the days it has, and the line saying so. */
  flooded: { house: 'entity', days: 'count', line: 'event' },
  ...FLOODLINE_TABLES,
  ...BANK_TABLES,
};

/** The wet tiles of house row `h`, walls included. */
function wetIn(ctx: SystemContext, h: EntityRow): number[] {
  const map = ctx.world.map;
  const r = rectOf(h);
  const out: number[] = [];
  for (let y = r.y; y < r.y + r.h; y += 1)
    for (let x = r.x; x < r.x + r.w; x += 1)
      if (map.wet[y * map.width + x]) out.push(y * map.width + x);
  return out;
}

/** "Vigvald's cottage", or "the cottage" for a house nobody owns. */
export function named(ctx: SystemContext, h: EntityRow): string {
  const main = mainOf(ctx.world, h);
  const owner = main['owner'] ? entityOf(ctx.world, 'person', main['owner'] as number) : undefined;
  const size = sizeOf(ctx.content, main).name.toLowerCase();
  return owner ? `${owner['name'] as string}'s ${size}` : `the ${size}`;
}

/** Once a day: water in a house gets a line; soft walls long under water fall. */
export function floodHomes(ctx: SystemContext): void {
  const { world } = ctx;
  const weather = world.systems['weather'];
  const rows = tableOf(world, 'flooded');
  if (!weather?.['wetTiles'] && !rows.length) return;
  const byHouse = new Map(rows.map((r) => [r['house'] as number, r]));
  const houses = housesOf(world);
  // A row whose house is gone goes with it.
  for (const r of rows)
    if (!houses.some((h) => h.id === r['house'])) removeEntity(world, 'flooded', r.id);
  for (const h of houses) {
    const row = byHouse.get(h.id);
    const wet = h['state'] === 'built' ? wetIn(ctx, h) : [];
    if (!wet.length) {
      if (row) removeEntity(world, 'flooded', row.id);
      continue;
    }
    if (row) {
      row['days'] = (row['days'] as number) + 1;
      fallWalls(ctx, h, row, wet);
      continue;
    }
    const line = ctx.emit('build.homeFlooded', {
      causes: [weather?.['floodLine'] ?? 0].filter((l) => l > 0),
      data: { house: named(ctx, h) },
    });
    addEntity(world, 'flooded', { house: h.id, days: 1, line });
  }
}

/** The soft walls of `h` standing in water `fallDays` days or more fall, with one line. */
function fallWalls(ctx: SystemContext, h: EntityRow, row: EntityRow, wet: number[]): void {
  const { world, content } = ctx;
  const { soft, fallDays } = content.seasons.river;
  if ((row['days'] as number) < fallDays) return;
  const width = world.map.width;
  const under = new Set(wet);
  const walls = plansOf(world).filter((p) => {
    const part = planPart(content, p);
    const i = (p['y'] as number) * width + (p['x'] as number);
    return (
      p['house'] === h.id &&
      p['state'] === 'built' &&
      part.kind === 'wall' &&
      soft.includes(part.material) &&
      p['z'] === 0 &&
      under.has(i)
    );
  });
  if (!walls.length) return;
  const line = ctx.emit('build.wallsFell', {
    causes: [row['line'] as number],
    data: { house: named(ctx, h), count: walls.length, days: row['days'] as number },
  });
  for (const p of walls) fallPlan(ctx, p, line);
}
