// The stocks on the green (6E Slice 8, V-329 q3): they stand from the first day someone sits a
// sentence in them (defy `sentence`, a kind whose defy.json `punish` `day` is `green`, read as data)
// and come down `marks.stocks.stands` days after they were last used. By the market cross once one
// stands, where a sentence is seen at market; else on a free tile beside the green. People defy.ts
// reads the table as data and sits the sentenced there.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { crossOf } from '../build/index.ts';
import { addEntity } from '../entity/index.ts';
import { freeTile } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { besideGreen, stocksOf } from './tables.ts';

/** The stocks standing now, if any. */
export const standingStocks = (rows: EntityRow[]): EntityRow | undefined =>
  rows.find((r) => !r['fell']);

/** Where new stocks stand: by the market cross, or beside the green. */
function stocksSpot(ctx: SystemContext): { x: number; y: number } | undefined {
  const cross = crossOf(ctx.world);
  if (cross) {
    const at = { x: cross['x'] as number, y: (cross['y'] as number) + 1 };
    if (freeTile(ctx.world, ctx.content, at.x, at.y)) return at;
  }
  return besideGreen(ctx.world, ctx.content, 1, 8);
}

/** Each day: a sentence of a day in the stocks today raises them, or marks them used; a year
 * unused, they come down. */
export function stocksDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const today = (world.entities['sentence'] ?? []).filter(
    (s) => s['day'] === day && content.defy.punish[s['kind'] as string]?.day === 'green',
  );
  let row = standingStocks(stocksOf(world));
  for (const s of today) {
    const name = String(
      (world.entities['person'] ?? []).find((p) => p.id === s['person'])?.['name'] ?? 'someone',
    );
    if (!row) {
      const at = stocksSpot(ctx);
      if (!at) return;
      const line = ctx.emit('mark.stocks', {
        causes: [s['line'] as number],
        actors: [s['person'] as number],
        data: { name },
      });
      const id = addEntity(world, 'stocks', { ...at, line, used: world.tick, last: line, fell: 0 });
      row = stocksOf(world).find((r) => r.id === id)!;
    }
    Object.assign(row, { used: world.tick, last: s['line'] as number });
  }
  const stands = content.tales.marks.stocks.stands * TICKS_PER_DAY;
  if (row && !row['fell'] && world.tick - (row['used'] as number) >= stands)
    row['fell'] = ctx.emit('mark.stocksDown', { causes: [row['last'] as number], data: {} });
}
