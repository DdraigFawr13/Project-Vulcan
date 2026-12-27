// What a dragon is owed and what it takes (V-439 q2, the card): its price from the day's store and
// herd by its temper, who would carry that out, and what goes when nobody pays.
import { list, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { alive, ofPerson } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { flocksOf, keptOf } from '../flock/index.ts';
import { fromStore, storeCounts } from '../goods/index.ts';
import { isHunter } from '../defence/index.ts';
import { isDown } from '../health/index.ts';
import { driveOff, foodFrom, goodsWords } from '../raid/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fineOf, dragonWay } from './tables.ts';

const sum = (m: Iterable<number>): number => [...m].reduce((n, x) => n + x, 0);

const foodHeld = (world: WorldState, content: EngineContent): number =>
  sum(storeCounts(world, Object.keys(content.life.eat), true).values());

const herdOf = (world: WorldState): number =>
  sum(flocksOf(world).map((f) => keptOf(world, f).length));

/** Its price today: a greedy one's share of the food, the beasts and the fine things; the others'
 * share of the herd, or of the food where no beasts are kept. */
export function priceNow(world: WorldState, content: EngineContent, d: EntityRow) {
  const share = (n: number) => Math.floor(n * content.dragons.tributeShare);
  const [food, herd] = [foodHeld(world, content), herdOf(world)];
  const counts = [...storeCounts(world, content.dragon.fine, true)];
  const ofFine = sum(counts.map(([, n]) => n));
  const of = { ofFood: food, ofBeasts: herd, ofFine };
  if (dragonWay(content, d).takes === 'beasts')
    return herd
      ? { food: 0, beasts: Math.max(1, share(herd)), fine: '', ...of }
      : { food: share(food), beasts: 0, fine: '', ...of };
  const fine = counts.map(([k, n]) => [k, share(n)] as [string, number]).filter(([, n]) => n > 0);
  return { food: share(food), beasts: share(herd), fine: JSON.stringify(fine), ...of };
}

/** Whether there is anything to lay out as its price. */
export const hasPrice = (d: EntityRow): boolean =>
  !!d['food'] || !!d['beasts'] || fineOf(d).length > 0;

/** The grown-ups up to it who would carry its price out, and those whose nature refuses, with
 * the trait that does. */
export function carriersOf(world: WorldState, content: EngineContent) {
  const willing: EntityRow[] = [];
  const unwilling: { p: EntityRow; trait: string }[] = [];
  for (const p of alive(world)) {
    if (!grown(world, content, p) || isDown(world, p.id)) continue;
    if (isHunter(content, p)) continue;
    const trait = ofPerson(world, 'trait', p.id)
      .map((t) => t['trait'] as string)
      .find((t) => content.dragon.unwilling.includes(t));
    if (trait) unwilling.push({ p, trait });
    else willing.push(p);
  }
  return { willing, unwilling };
}

/** "2,598 food, 4 beasts and 115 carvings": food as one number, whatever the kinds. */
export function lootWords(
  content: EngineContent,
  { food, beasts, fine }: { food: number; beasts: number; fine: [string, number][] },
): string {
  const parts = [
    ...(food > 0 ? [`${food} food`] : []),
    ...(beasts > 0 || fine.some(([, n]) => n > 0) ? [goodsWords(content, fine, beasts)] : []),
  ];
  return parts.length ? list(parts) : content.dragon.words['nothing']!;
}

/** Hands its price over; what was there to give. */
export function handOver(ctx: SystemContext, d: EntityRow): string {
  const fine = fineOf(d).map(([k, n]) => [k, fromStore(ctx.world, k, n, true)] as [string, number]);
  const food = sum(foodFrom(ctx, d['food'] as number, true).map(([, n]) => n));
  const beasts = driveOff(ctx, d['beasts'] as number);
  return lootWords(ctx.content, { food, beasts, fine });
}

/** What it takes when nobody pays, never fine things: a share of the food, or beasts, or food in
 * their place where there are none. */
export function helpItself(ctx: SystemContext, d: EntityRow): string {
  const { world, content } = ctx;
  const way = dragonWay(content, d);
  const beasts = way.takes === 'beasts' ? driveOff(ctx, way.beasts) : 0;
  const want =
    way.takes === 'food'
      ? Math.floor(foodHeld(world, content) * content.dragons.tributeShare)
      : beasts
        ? 0
        : way.beasts * content.dragon.perBeast;
  const food = sum(foodFrom(ctx, want, true).map(([, n]) => n));
  return lootWords(content, { food, beasts, fine: [] });
}
