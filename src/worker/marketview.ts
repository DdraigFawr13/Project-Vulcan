// The market page (6D Slice 8, V-260, mock-up q3): the carts from the neighbours, what is coming
// next, and the lord's market right; once granted, market days. Opened from a cart waiting on the
// green, the market cross, or a line on the town page. A pure read of the world: every word is
// content (town.json `market`, lord.json) or the engine's own answer (GAME-02). Nothing here
// trades, sends or picks anyone (V-041): the stock levels decide what a cart may take.
import { content } from '../content/index.ts';
import {
  clockAt,
  favourAt,
  greenOf,
  marketOf,
  nextCart,
  piecesOf,
  recordOf,
  stageOf,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { MarketView } from './protocol-town.ts';

type Line = (e: SimEvent | Stub) => LedgerLine;

const MARKET_CROSS = 'market-cross';

/** The carts on the green now (a cart waits until its `until`). */
export const cartsWaiting = (world: WorldState): number =>
  (world.entities['cart'] ?? []).filter((c) => (c['until'] as number) > world.tick).length;

/** Where the waiting carts stand for the map: the green, then a tile each side, outwards, on the
 * map. */
export function cartSpots(world: WorldState): { x: number; y: number }[] {
  const g = greenOf(world);
  const out: { x: number; y: number }[] = [];
  const n = Math.min(cartsWaiting(world), world.map.width);
  for (let i = 0; out.length < n; i += 1) {
    const x = g.x + Math.ceil(i / 2) * (i % 2 ? 1 : -1);
    if (x >= 0 && x < world.map.width) out.push({ x, y: g.y });
  }
  return out;
}

/** The lines of the carts that came this year, newest first. */
function cartsThisYear(world: WorldState, line: Line): LedgerLine[] {
  const year = clockAt(world.tick, content.calendar).year;
  return (world.entities['cart'] ?? [])
    .filter(
      (c) =>
        clockAt(recordOf(world, c['line'] as number)?.tick ?? 0, content.calendar).year === year,
    )
    .map((c) => recordOf(world, c['line'] as number))
    .filter((e): e is SimEvent | Stub => !!e)
    .reverse()
    .map(line);
}

/** "Not granted yet. It needs the lord's favour at 75 (now 52) and the town a village (it is)." */
function rightWords(world: WorldState): string {
  if (marketOf(world)) return 'Granted by the lord: a market day each month.';
  const step = content.lord.favour.ladder.find((s) => s.id === 'market');
  const at = content.town.stages.findIndex((s) => s.id === content.town.market.right.stage);
  const stage = content.town.stages[at]!.name;
  const is = stageOf(world, content).index >= at ? 'it is' : 'it is not yet';
  const favour =
    step?.above === undefined
      ? ''
      : `the lord's favour at ${step.above} (now ${favourAt(world, content)}) and `;
  return `Not granted yet. It needs ${favour}the town a ${stage} (${is}).`;
}

/** "Day 14 of Mistmonth" for the next market day (day `day.on` of a month at `pedlar.hour`). */
function nextMarketDay(world: WorldState): string {
  const { monthNames } = content.calendar;
  const c = clockAt(world.tick, content.calendar);
  const on = content.town.market.day.on;
  const past = c.day > on || (c.day === on && c.hour >= content.town.market.pedlar.hour);
  const month = (c.month + (past ? 1 : 0)) % monthNames.length;
  return `Day ${on} of ${monthNames[month]!}, from ${String(content.town.market.pedlar.hour).padStart(2, '0')}:00`;
}

/** The market page. */
export function marketView(world: WorldState, line: Line): MarketView {
  const granted = marketOf(world);
  const cross = piecesOf(world, MARKET_CROSS).find((f) => f['state'] === 'built');
  const next = granted
    ? `Market day: ${nextMarketDay(world)}.`
    : (() => {
        const n = nextCart({ world, content });
        const where = n.from.place ? `from ${n.from.place}` : content.town.market.pedlar.road;
        return `After ${n.come.after}, on Day ${n.come.day} of ${n.come.month}, ${where}.`;
      })();
  const day = world.systems['market']?.['dayLine'] ?? 0;
  const last = day ? recordOf(world, day) : undefined;
  return {
    sub: content.town.market.page,
    right: rightWords(world),
    ...(granted && recordOf(world, granted) && { rightLine: line(recordOf(world, granted)!) }),
    next,
    ...(last && { lastDay: line(last) }),
    carts: cartsThisYear(world, line),
    spots: cartSpots(world),
    ...(cross && { cross: { x: cross['x'] as number, y: cross['y'] as number } }),
  };
}
