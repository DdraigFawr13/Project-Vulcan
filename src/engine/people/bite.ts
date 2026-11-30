// A bite to take along (time-use fix, V-230): someone who walked over `life.bite.far` steps to eat
// and has work to go back to takes food along for the rest of their working day, at most
// `life.bite.most` of what they ate from, in their pack (as a scout's, `land/camp.ts`), and eats
// it where they are when hungry. Anvil's fellers walked about two hours to each meal at the store.
// Nobody is sent (V-041): it is what anyone does who works far from the food. No line per bite,
// as none per meal or drink (V-036).
// Packed for the day (walking slice, V-270): someone who walked that far to eat from work within
// the last `life.bite.days` days packs at the day's start instead, from food near home, so the
// first long walk back is saved too.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { layItem, takeFrom } from '../goods/index.ts';
import { eatPack, packOfPerson, packUp } from '../land/index.ts';
import { needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { lineOf } from '../band/index.ts';
import { eatStash } from './defy.ts';
import { farWorker } from './farwork.ts';

export const BITE_FIELDS = {
  /** Steps on the way when they set off to eat, else 0. */
  eatWalk: 'int',
  /** The day (1 + its index) they last walked over `life.bite.far` steps to eat in work hours. */
  farEat: 'int',
  /** The day (1 + its index) they last thought of packing for the day, once a day. */
  packDay: 'int',
  /** 1 while on their way to food to pack for the day, not to eat. */
  packing: 'int',
} as const;

const dayNo = (tick: number): number => Math.floor(tick / TICKS_PER_DAY) + 1;

/** Setting off to eat on a walk of `steps`; `working` when it is in their work hours. */
export function setOffToEat(
  ctx: SystemContext,
  p: EntityRow,
  steps: number,
  working: boolean,
): void {
  p['eatWalk'] = steps;
  if (working && steps > ctx.content.life.bite.far) p['farEat'] = dayNo(ctx.world.tick);
}

/** Hungry, they eat what they carry where they stand: a stash pocketed from the store (P6.7),
 * else food in the pack. */
export const eatCarried = (ctx: SystemContext, p: EntityRow): boolean =>
  eatStash(ctx, p) || eatPack(ctx, p);

/** Food in `p`'s pack. */
const packFood = (ctx: SystemContext, p: EntityRow): EntityRow | undefined =>
  packOfPerson(ctx.world, p).find((i) => (ctx.content.life.eat[i['kind'] as string] ?? 0) > 0);

/** Whether they came to this food on a walk over `life.bite.far` steps, or to pack for the day
 * (`packForDay`); clears both. */
const cameFar = (ctx: SystemContext, p: EntityRow): boolean => {
  const far = ((p['eatWalk'] as number) ?? 0) > ctx.content.life.bite.far || p['packing'] === 1;
  p['eatWalk'] = 0;
  p['packing'] = 0;
  return far;
};

/** Just eaten from `food` after a long walk to it, with work waiting and `hours` of it left:
 * they take along what will keep them over their `food` line till then. */
export function takeBite(ctx: SystemContext, p: EntityRow, food: EntityRow, hours: number): void {
  const { world, content } = ctx;
  if (!cameFar(ctx, p) || !p['job'] || packFood(ctx, p)) return;
  // A miner gone out with a pack fills it again for the days out there (V-231).
  if (p['packed'] && farWorker(ctx, p)) {
    packUp(ctx, p, content.work.mine.days, false);
    return;
  }
  if (hours <= 0) return;
  const value = needOf(world, p.id, 'food')?.['value'] as number | undefined;
  const gives = content.life.eat[food['kind'] as string] ?? 0;
  // The last of the stack was just eaten: nothing left there to take.
  if (value === undefined || gives <= 0 || !((food['count'] as number) > 0)) return;
  const count = Math.min(content.life.bite.most, Math.ceil(shortOf(ctx, p, value, hours) / gives));
  if (count <= 0) return;
  const [kind, quality, made] = [
    food['kind'] as string,
    food['quality'] as string,
    food['made'] as number,
  ];
  const took = takeFrom(world, food, count);
  if (took > 0)
    layItem(
      world,
      { kind, count: took, x: -1, y: -1, z: 0, made },
      { owner: p.id, state: 'pack', quality },
    );
}

/** Food `p` will be short of their food line `hours` from now, at `value`. */
const shortOf = (ctx: SystemContext, p: EntityRow, value: number, hours: number): number => {
  const fall = ctx.content.life.needs.find((n) => n.id === 'food')?.fall ?? 0;
  return fall * hours - (value - lineOf(ctx, p, 'food'));
};

/** At their first minute in work hours each day, with `hours` of work ahead: someone who walked
 * far to eat from work lately, with no food in the pack and short of food before work ends, sets
 * off to the `nearest` food when it is within `life.bite.far` steps, to
 * pack the day's food there (`takeBite`). True when they set off; `go` walks them there. */
export function packForDay(
  ctx: SystemContext,
  p: EntityRow,
  hours: number,
  nearest: () => EntityRow | undefined,
  go: (to: EntityRow) => boolean,
): boolean {
  const { world, content } = ctx;
  const today = dayNo(world.tick);
  if (p['packDay'] === today) return false;
  p['packDay'] = today;
  const bite = content.life.bite;
  const farEat = (p['farEat'] as number) ?? 0;
  const lately = farEat > 0 && today - farEat < bite.days;
  if (!lately || !p['job'] || packFood(ctx, p) || farWorker(ctx, p)) return false;
  const food = nearest();
  if (!food) return false;
  const value = needOf(world, p.id, 'food')?.['value'] as number | undefined;
  if (value === undefined || shortOf(ctx, p, value, hours) <= 0) return false;
  const far = Math.max(
    Math.abs((food['x'] as number) - (p['x'] as number)),
    Math.abs((food['y'] as number) - (p['y'] as number)),
  );
  if (food['z'] !== p['z'] || far > bite.far || !go(food)) return false;
  p['packing'] = 1;
  p['eatWalk'] = 0;
  return true;
}
