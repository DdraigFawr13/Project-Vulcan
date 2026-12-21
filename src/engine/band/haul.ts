// Carrying (P2.4): anyone free carries what lies outside the stores into the nearest that takes
// it, onto a matching stack; the home store grows when a load finds no room. Once a store of a
// kind stands (5B Bundle 1), its kind's stacks in the home store are carried over to it. Each load
// picked up off the ground is a trip gathered there (goods/trips.ts). Split out of jobs.ts.
import type { EntityRow } from '../core/index.ts';
import {
  depotAt,
  depotsFor,
  depotTakes,
  depotSlot,
  depotsOf,
  growSpot,
  growStore,
  inHomeStore,
  inStore,
  itemsAt,
  itemsOf,
  layItem,
  mergeTrails,
  noteTrip,
  slotFor,
  stacksByTile,
  type StacksByTile,
  storedEnough,
  takeFrom,
  trailOf,
  trailText,
} from '../goods/index.ts';
import {
  atYard,
  yardKiln,
  butcherYard,
  middensOf,
  planTiles,
  roomAt,
  roomFloors,
} from '../build/index.ts';
import { canReach, type Spot } from '../paths/index.ts';
import { dailyOf } from '../keep/index.ts';
import { dressCarcass } from '../wild/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { busy, layAround, same, spotOf } from './spots.ts';
import { tallyAdd } from './tally.ts';
import { walkTo } from './walk.ts';
import { deliverTithe, takeUpTithe, TITHE, tithePickUp } from './tithehaul.ts';
import { ASK, askPickUp, deliverAsk } from './askhaul.ts';

/** The tick before which they do not look for work again after finding none. */
export const LOOK_AGAIN = 30;

/** Carrying: to the nearest store that takes what they hold; the home store grows when the load
 * finds no room. A good the stores already hold their plate of goes only to a store of its kind
 * (goods/plates.ts). */
export function deliver(ctx: SystemContext, p: EntityRow, load: EntityRow): void {
  const { world, content } = ctx;
  const kind = load['kind'] as string;
  const count = load['count'] as number;
  const here = spotOf(p);
  const made = load['made'] as number;
  // The lord's share goes to the tithe barn (6C Slice 2).
  if (load['state'] === TITHE && deliverTithe(ctx, p, load)) return;
  // What an ask wants goes there too, set apart (6C Slice 3).
  if (load['state'] === ASK && deliverAsk(ctx, p, load)) return;
  if (content.work.haul.midden.includes(kind)) return deliverWaste(ctx, p, load, here);
  if (kind === content.town.butcher.item) return deliverCarcass(ctx, p, load, here);
  // Past its plate a good goes only to a store of its kind, once one stands; till then (a cleared
  // site's logs) to the home store as before. Carried out of a room, it goes wherever there is room.
  const own = storedEnough(world, content)(load) && depotsFor(world, content, kind).length > 0;
  const grade = (load['quality'] as string) || 'plain';
  const home = () => slotFor(world, content, kind, count, here, grade) ?? growStore(ctx, made);
  const slot = own
    ? (depotSlot(world, content, kind, count, here, grade) ??
      (indoors(ctx, here) ? home() : undefined))
    : home();
  if (!slot && aside(ctx, p, load, here)) return;
  if (!slot) {
    // Nowhere to put it: set it down here and look for work again later.
    Object.assign(load, { ...here, holder: 0 });
    p['next'] = world.tick + LOOK_AGAIN;
    p['job'] = '';
    return;
  }
  if (!same(slot, here)) {
    if (!walkTo(ctx, p, slot)) {
      Object.assign(load, { ...here, holder: 0 });
      p['job'] = '';
    }
    return;
  }
  tallyAdd(ctx, 'hauled', count);
  const stack = itemsAt(world, here.x, here.y, here.z).find(
    (i) => i['kind'] === kind && ((i['quality'] as string) || 'plain') === grade,
  );
  if (stack) {
    stack['count'] = (stack['count'] as number) + count;
    // A wet load wets the stack it joins (keep `wet.ts`).
    stack['wet'] = Math.max(stack['wet'] as number, load['wet'] as number);
    // The stack keeps where both lots came from.
    const trails = [trailOf(stack), trailOf(load)];
    stack['trail'] = trailText(mergeTrails(trails, content.metal.trail.most));
    takeFrom(world, load, count);
  } else Object.assign(load, { ...here, holder: 0 });
  p['job'] = '';
}

/** Waste (offal) goes to the midden, where it is used up with no line (P5.4a, V-072). */
function deliverWaste(ctx: SystemContext, p: EntityRow, load: EntityRow, here: Spot): void {
  const { world } = ctx;
  const midden = middensOf(world)[0];
  const at = midden && { x: midden.x, y: midden.y, z: 0 };
  if (at && same(at, here)) {
    takeFrom(world, load, load['count'] as number);
    p['job'] = '';
    return;
  }
  if (at && walkTo(ctx, p, at)) return;
  Object.assign(load, { ...here, holder: 0 });
  p['job'] = '';
  p['next'] = world.tick + LOOK_AGAIN;
}

/** A kill dragged whole to the butcher's yard (6D Slice 2) and dressed there in
 * `town.butcher.minutes` (person `task` `dress`, `work` the minutes left); with no yard, or no
 * way there, it is set down. */
function deliverCarcass(ctx: SystemContext, p: EntityRow, load: EntityRow, here: Spot): void {
  const { world, content } = ctx;
  const yard = butcherYard(world);
  if (yard && !same(yard, here)) {
    p['task'] = 'drag';
    if (walkTo(ctx, p, yard)) return;
  }
  if (!yard || !same(yard, here)) {
    Object.assign(load, { ...here, holder: 0 });
    Object.assign(p, { job: '', task: '', next: world.tick + LOOK_AGAIN });
    return;
  }
  if (p['task'] !== 'dress')
    Object.assign(p, { task: 'dress', work: content.town.butcher.minutes });
  p['work'] = (p['work'] as number) - 1;
  if ((p['work'] as number) > 0) return;
  dressCarcass(ctx, load, p.id, here);
  Object.assign(p, { job: '', task: '', work: 0 });
}

/** Whether a spot is on a house room's floor: nothing is left lying there (a hearth's tile). */
const indoors = (ctx: SystemContext, at: Spot): boolean =>
  at.z === 0 && !!roomAt(ctx.world, ctx.content, at.x, at.y);

/** In a store of another kind (true), of its own kind (false), or in none (undefined). */
function astray(ctx: SystemContext, kind: string, at: Spot): boolean | undefined {
  const d = depotAt(ctx.world, at.x, at.y, at.z);
  return d && !depotTakes(ctx.content, d, kind);
}

/** Goods lying where a house or room is planned (build/clearing.ts), or in a store of another
 * kind, that no store has room for are set down on the nearest free tile outside every plan and
 * store; true when all of it was. */
function aside(ctx: SystemContext, p: EntityRow, load: EntityRow, here: Spot): boolean {
  if (here.z !== 0) return false;
  const planned = planTiles(ctx.world).has(here.y * ctx.world.map.width + here.x);
  if (!planned && !astray(ctx, load['kind'] as string, here)) return false;
  const count = load['count'] as number;
  const laid = layAround(
    ctx,
    load['kind'] as string,
    count,
    here,
    load['made'] as number,
    load['trail'] as string,
  );
  if (!laid) return false;
  takeFrom(ctx.world, load, laid);
  p['job'] = '';
  return laid === count;
}

/** Picks up what lies on their tile: all of it, or a load. */
function pickUp(ctx: SystemContext, p: EntityRow, item: EntityRow): void {
  const load = ctx.content.work.haul.load;
  const count = item['count'] as number;
  const [x, y, z] = [item['x'] as number, item['y'] as number, item['z'] as number];
  if (z === 0 && !inStore(ctx.world, x, y, z)) noteTrip(ctx.world, item['kind'] as string, x, y, 0);
  // A kill lying whole is dragged, slower (walk.ts), to the butcher's yard (6D Slice 2).
  p['task'] = item['kind'] === ctx.content.town.butcher.item ? 'drag' : '';
  if (count <= load) {
    item['holder'] = p.id;
    return;
  }
  takeFrom(ctx.world, item, load);
  const id = layItem(
    ctx.world,
    {
      kind: item['kind'] as string,
      count: load,
      ...spotOf(p),
      made: item['made'] as number,
    },
    { trail: item['trail'] as string, wet: item['wet'] as number },
  );
  const carried = itemsOf(ctx.world).find((i) => i.id === id)!;
  carried['holder'] = p.id;
}

/** A minute towards the load they chose: picked up once they stand on it; false when it has
 * gone or cannot be reached (and they let it go). */
export function haulMinute(ctx: SystemContext, p: EntityRow): boolean {
  const item = itemsOf(ctx.world).find((i) => i.id === p['target'] && !i['holder']);
  if (item && same(spotOf(item), spotOf(p))) {
    if (!tithePickUp(ctx, p, item) && !askPickUp(ctx, p, item)) pickUp(ctx, p, item);
    p['target'] = -1;
    return true;
  }
  if (item && walkTo(ctx, p, spotOf(item))) return true;
  p['target'] = -1;
  // Gone for an ask's sake (6C Slice 3): no longer on the way.
  if (p['ask']) {
    for (const a of ctx.world.entities['ask'] ?? [])
      if ((a['going'] as number[]).includes(p.id)) a['going'] = [];
    p['ask'] = 0;
  }
  return false;
}

/** The nearest load counting food past its plate, found by the last plain look (one scan serves
 * both: the spare look comes right after a plain one that found nothing). */
let spareSeen:
  { world: object; person: number; tick: number; item: EntityRow | undefined } | undefined;

/** Something that should be carried to a store, nearest them: lying outside the stores, or in the
 * home store when a store of its kind has room for it. */
function chooseLoad(ctx: SystemContext, p: EntityRow, spare: boolean): EntityRow | undefined {
  const seen = spareSeen;
  if (spare && seen?.world === ctx.world && seen.person === p.id && seen.tick === ctx.world.tick)
    return seen.item;
  const { world, content } = ctx;
  const kinds = content.work.haul.kinds;
  const waste = content.work.haul.midden;
  const midden = middensOf(world)[0];
  const yard = butcherYard(world);
  const carcass = content.town.butcher.item;
  const taken = busy(world, p, 'haul');
  const from = spotOf(p);
  let best: EntityRow | undefined;
  let far = Infinity;
  let bestSpare: EntityRow | undefined;
  let farSpare = Infinity;
  // A load the full store has no room for, and cannot grow for, stays where it lies; carrying
  // it would only set it down again (seen on a forest seed once a house's site was cleared).
  // Worked out only for a load that would be nearest, once per kind and size.
  let grows: boolean | undefined;
  // Nothing moves during the look, so the stacks by tile are worked out once for its slot searches.
  let stacks: StacksByTile | undefined;
  const index = () => (stacks ??= stacksByTile(world));
  const fits = new Map<string, boolean>();
  const room = (i: EntityRow) => {
    grows ??= growSpot(world, content) !== undefined;
    if (grows) return true;
    const q = (i['quality'] as string) || 'plain';
    const key = `${i['kind']}:${i['count']}:${q}`;
    if (!fits.has(key))
      fits.set(
        key,
        !!slotFor(world, content, i['kind'] as string, i['count'] as number, from, q, index()),
      );
    return fits.get(key)!;
  };
  // Goods in the home store are carried over to a store of their kind with room for the load.
  const slots = new Map<string, boolean>();
  const keeps = (i: EntityRow) => {
    const q = (i['quality'] as string) || 'plain';
    const key = `${i['kind']}:${i['count']}:${q}`;
    if (!slots.has(key))
      slots.set(
        key,
        depotSlot(world, content, i['kind'] as string, i['count'] as number, from, q, index()) !==
          undefined,
      );
    return slots.get(key)!;
  };
  // Food in a larder is carried down to its cellar once it has room (not back up: only a slot
  // below counts).
  const cool = new Map<string, boolean>();
  const cellared = depotsOf(world).some((d) => d['z'] !== 0);
  const cooler = (i: EntityRow, at: Spot) => {
    if (!cellared || at.z !== 0) return false;
    const key = `${i['kind']}:${i['count']}`;
    if (!cool.has(key)) {
      const slot = depotSlot(
        world,
        content,
        i['kind'] as string,
        i['count'] as number,
        from,
        'plain',
        index(),
      );
      cool.set(key, slot !== undefined && slot.z > 0);
    }
    return cool.get(key)!;
  };
  const enough = storedEnough(world, content);
  const keep = content.work.keep;
  // Past its plate a good lying on a room's floor (a carpenter's spare logs) is carried out all the
  // same: it would take the hearth's tile (furniture.test). Food by the hearth stays to be eaten.
  let floors: Set<number> | undefined;
  const cluttered = (i: EntityRow, at: Spot) => {
    if (at.z !== 0 || content.life.eat[i['kind'] as string] !== undefined) return false;
    floors ??= roomFloors(world, content);
    return floors.has(at.y * world.map.width + at.x);
  };
  // Goods on a planned house's tiles are carried off whatever the Stock level (clearing.ts).
  const clearing = planTiles(world);
  for (const i of itemsOf(world)) {
    // Kept with the cart (the band's candles) stays there.
    if (i['holder'] || taken.has(i.id) || i['state'] === 'kept') continue;
    const at = spotOf(i);
    const marked = at.z === 0 && clearing.has(at.y * world.map.width + at.x);
    // Offal is carried to the midden and nowhere else; a midden sited, and not already on it. A
    // kill lying whole likewise goes only to the butcher's yard (6D Slice 2).
    const whole = i['kind'] === carcass;
    const to = whole ? yard : midden;
    const dirt = whole || waste.includes(i['kind'] as string);
    if (dirt && (!to || (at.x === to.x && at.y === to.y))) continue;
    // A whole kill with no way on to the yard is left where it lies (it would be set down again).
    if (whole && !canReach(content, world.map, at, yard!)) continue;
    // Clay (or limestone) lying about its yard's built kiln is the yard's heap, fired there (6D
    // Slice 2); while the kiln is still a plan it is carried to town as before.
    const heap = content.town.yard.kinds.find((k) => k.item === i['kind']);
    const yardHeap = heap && at.z === 0 && atYard(world, content, heap.id, at.x, at.y);
    if (yardHeap && yardKiln(world, heap.id)) continue;
    if (!marked && !dirt && !kinds.includes(i['kind'] as string)) continue;
    // What spoils fastest is carried first, as if it lay `keep.haulBonus` tiles nearer.
    const d =
      Math.max(Math.abs(at.x - from.x), Math.abs(at.y - from.y)) -
      (dailyOf(content, i['kind'] as string) >= keep.haulFirst ? keep.haulBonus : 0);
    if (d >= far && d >= farSpare) continue;
    // In a store of its kind it stays; in another's (logs of the site's own trees) it goes out.
    const stray = astray(ctx, i['kind'] as string, at);
    if (stray === false && !cooler(i, at)) continue;
    // In the home store: only to be carried over to a store of its kind. Past its plate, a good
    // lies where it was made (LESSONS: carried, a surplus kept the band hauling all year).
    let plain = true;
    let extra = true;
    if (inHomeStore(world, at.x, at.y, at.z)) {
      if (!keeps(i)) continue;
    } else if (!marked && !dirt && !stray) {
      // Food that spoils is carried in past its plate too (in the open it spoils twice as fast),
      // but only by someone with nothing else to do: a harvest heap must not stop the building.
      const spoils = (i['rot'] as number) > 0 || dailyOf(content, i['kind'] as string) > 0;
      plain = enough(i) ? cluttered(i, at) : room(i);
      // As `deliver` places it: past its plate, with a store of its kind standing, only that
      // store (or the home store from indoors) takes it, else it is set down again at once.
      const own = enough(i) && depotsFor(world, content, i['kind'] as string).length > 0;
      extra =
        enough(i) && !spoils
          ? cluttered(i, at)
          : own
            ? keeps(i) || (indoors(ctx, at) && room(i))
            : room(i);
    }
    plain &&= d < far;
    extra &&= d < farSpare;
    if ((!plain && !extra) || !canReach(content, world.map, from, at)) continue;
    if (plain) [best, far] = [i, d];
    if (extra) [bestSpare, farSpare] = [i, d];
  }
  spareSeen = { world, person: p.id, tick: world.tick, item: bestSpare };
  return spare ? bestSpare : best;
}

/** Carrying the nearest load to a store; `spare`, also food past its plate that would spoil. */
export function takeUpHauling(ctx: SystemContext, p: EntityRow, spare = false): boolean {
  // The lord's share first, once the tithe barn stands (tithehaul.ts).
  if (takeUpTithe(ctx, p)) return true;
  const item = chooseLoad(ctx, p, spare);
  if (!item || !walkTo(ctx, p, spotOf(item))) return false;
  p['job'] = 'haul';
  p['target'] = item.id;
  return true;
}
