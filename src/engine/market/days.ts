// Market days (6D Slice 6 part 2, V-257): while the valley holds the lord's market right (lord
// `marketOf`), on day `day.on` of each month at `pedlar.hour`, `day.carts` carts come from the
// neighbours within `day.reach` days, one each, the farther ones too, each swapping as a pedlar's
// cart does. `day.stay` in 100 market days a traveller from one of those places likes the valley
// and asks to stay: the market's state `traveller` (the day's line) and `from` (the place's index
// among the valley's neighbours, plus one) are read by the strangers as data, and the Strangers law
// answers as it does for anyone. Folk look the carts over after work (people `market.ts`).
import { TICKS_PER_DAY, TICKS_PER_HOUR, clockAt, list } from '../core/index.ts';
import { marketOf } from '../lord/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { cartComes, cartHeld, nearOf, nextSource, type Source } from './cart.ts';

/** Whether today, at this hour, is a market day's start. */
export function marketDayDue(ctx: SystemContext): boolean {
  const { world, content } = ctx;
  if (!marketOf(world) || world.tick % TICKS_PER_HOUR) return false;
  const c = clockAt(world.tick, content.calendar);
  return c.hour === content.town.market.pedlar.hour && c.day === content.town.market.day.on;
}

/** The day's carts: the next in turn from within reach, no place twice. */
function sourcesOf(ctx: SystemContext): Source[] {
  const d = ctx.content.town.market.day;
  const many = Math.min(d.carts, Math.max(1, nearOf(ctx, d.reach).length));
  const out: Source[] = [];
  for (let k = 0; out.length < many && k < d.carts * 4; k++) {
    const src = nextSource(ctx, d.reach);
    if (!out.some((o) => o.place === src.place)) out.push(src);
  }
  return out;
}

/** A market day: its line, the carts, and now and then a traveller who asks to stay. */
export function holdMarketDay(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  // Raiders camped on a road keep its carts away (V-381); with every road held there is no market.
  const srcs = sourcesOf(ctx).filter((s) => !cartHeld(ctx, s.place));
  const n = srcs.length;
  if (!n) return;
  const line = ctx.emit('market.day', {
    causes: [marketOf(world)],
    data: {
      carts: n === 1 ? 'one cart' : `${n} carts`,
      places: list(
        srcs.map((s) => s.place || content.town.market.pedlar.road.replace(/^from /, '')),
      ),
    },
  });
  state['day'] = Math.floor(world.tick / TICKS_PER_DAY);
  state['dayLine'] = line;
  state['dayCarts'] = n;
  for (const src of srcs) cartComes(ctx, src, line);
  const rng = ctx.rng();
  if (rng.int(100) >= content.town.market.day.stay) return;
  const from = srcs[rng.int(n)]!;
  const at = neighboursOf(world.seed, content).findIndex((h) => h.name === from.place);
  if (at < 0) return;
  state['traveller'] = line;
  state['from'] = at + 1;
}

/** Whether today is a market day (for the people, who look the carts over after work). */
export const marketToday = (world: {
  tick: number;
  systems: Record<string, Record<string, number>>;
}) => (world.systems['market']?.['day'] ?? -1) === Math.floor(world.tick / TICKS_PER_DAY);
