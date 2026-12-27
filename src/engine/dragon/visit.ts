// A dragon's visit (V-439 q2, q3 and the card): by day it flies in over the edge of the map from
// its lair's side and comes down on open ground near the green, one stop. A hunter who came for the
// price on its head meets it (meet.ts); else, or when it wins, it waits `stay` minutes while the
// valley answers (its card): its price laid out by those willing, a price set on its head
// (bounty.ts), or nothing. Unpaid it helps itself and may burn a roof nobody is in; then it goes
// home over the same edge. It never touches anyone who did not choose to stand.
import { cheb, list, type EntityRow } from '../core/index.ts';
import { WAYS } from '../band/index.ts';
import { dragonFire } from '../blaze/index.ts';
import { greenOf, openNear } from '../build/index.ts';
import { addMemory } from '../needs/index.ts';
import { seersOf } from '../raid/index.ts';
import { refuse, type SystemContext } from '../sim/index.ts';
import { bookNext, NOWHERE, onTheClock } from './book.ts';
import { hunterReady } from './bounty.ts';
import { carriersOf, handOver, hasPrice, helpItself, priceNow } from './price.ts';
import { dragonAsks, dragonWay, fill } from './tables.ts';

/** Open ground near the green on its lair's side, with room for its size; any open tile else. */
function landing(ctx: SystemContext, d: EntityRow): { x: number; y: number } {
  const { near, far, wide } = ctx.content.dragon.land;
  const g = greenOf(ctx.world);
  const [dx, dy] = WAYS[d['dir'] as string] ?? [0, 1];
  const c = { x: g.x + dx * near, y: g.y + dy * near };
  const open = (x: number, y: number) => !!openNear(ctx, { x, y }, 0, g);
  const clear = (x: number, y: number) => {
    const away = cheb({ x, y, z: 0 }, g);
    if (away < near || away > far) return false;
    for (let i = -wide; i <= wide; i += 1)
      for (let j = -1; j <= 1; j += 1) if ((i || j) && !open(x + i, y + j)) return false;
    return true;
  };
  return openNear(ctx, c, far, g, clear) ?? openNear(ctx, c, far, g) ?? g;
}

/** The tile where the way from the green towards its lair leaves the map. */
function edgeOf(ctx: SystemContext, d: EntityRow): { x: number; y: number } {
  const { width, height } = ctx.world.map;
  const [dx, dy] = WAYS[d['dir'] as string] ?? [0, 1];
  let { x, y } = greenOf(ctx.world);
  while (x + dx >= 0 && y + dy >= 0 && x + dx < width && y + dy < height) [x, y] = [x + dx, y + dy];
  return { x, y };
}

/** It sets out over the edge of the map. */
export function flyIn(ctx: SystemContext, d: EntityRow): void {
  const edge = edgeOf(ctx, d);
  const to = landing(ctx, d);
  Object.assign(d, NOWHERE, { state: 'sky', x: edge.x, y: edge.y, hx: edge.x, hy: edge.y });
  Object.assign(d, { gx: to.x, gy: to.y });
  onTheClock(ctx, d);
}

/** One minute in the air towards (x, y); true once there. */
export function fly(ctx: SystemContext, d: EntityRow, x: number, y: number): boolean {
  const step = (from: number, to: number) =>
    from + Math.sign(to - from) * Math.min(ctx.content.dragon.fly, Math.abs(to - from));
  Object.assign(d, { x: step(d['x'] as number, x), y: step(d['y'] as number, y) });
  return d['x'] === x && d['y'] === y;
}

/** It is down: the visit's one stop. With no hunter to meet it, its card comes from this line. */
export function land(ctx: SystemContext, d: EntityRow): void {
  const { world, content } = ctx;
  const w = content.dragon.words;
  const hunter = hunterReady(ctx);
  d['came'] = ctx.emit('dragon.came', {
    causes: [d['near'] as number, d['last'] as number],
    actors: hunter ? [hunter.id] : [],
    data: {
      ...{ name: d['name'] as string, lair: d['lair'] as string, ask: hunter ? '' : '1' },
      how: hunter
        ? w['why.hunter']!.replace('{hunter}', hunter['name'] as string)
        : w[`comes.${d['temper'] as string}`]!,
    },
  });
  Object.assign(d, { state: 'in', at: world.tick, last: d['came'] });
  d['visits'] = (d['visits'] as number) + 1;
  for (const p of seersOf(ctx, { x: d['x'] as number, y: d['y'] as number }))
    addMemory(ctx, p.id, content.dragon.memories.seen, d['came'] as number, 0);
  if (!hunter) waitOn(ctx, d, d['came'] as number);
}

/** From `line` on the valley may answer it: its price as the store stands now. */
export function waitOn(ctx: SystemContext, d: EntityRow, line: number): void {
  const { world, content } = ctx;
  Object.assign(d, priceNow(world, content, d), { ask: line, last: line });
  d['act'] = world.tick + content.dragon.stay;
}

/** The order to lay out its price (the card's plate): those willing begin to carry it out. */
export function layPrice(ctx: SystemContext, d: EntityRow | undefined, cause: number): void {
  const { world, content } = ctx;
  if (!dragonAsks(d) || !hasPrice(d) || !carriersOf(world, content).willing.length)
    return refuse(ctx, 'layPrice', 'it is too late, or there is nothing to lay out', cause);
  d['order'] = cause;
  d['act'] = Math.min(d['act'] as number, world.tick + content.dragon.carry);
}

/** The wait is over: the price if it was ordered, else it helps itself. */
export function act(ctx: SystemContext, d: EntityRow): void {
  const paid = !!d['order'] && pay(ctx, d);
  if (!paid) takeUnpaid(ctx, d);
  bookNext(ctx, d, paid ? 'paid' : 'unpaid');
  goHome(d);
}

/** Those willing lay its price out. A greedy one takes it; the others may scorn it, and then it is
 * carried back. True when it was taken. */
function pay(ctx: SystemContext, d: EntityRow): boolean {
  const { world, content } = ctx;
  const { willing, unwilling } = carriersOf(world, content);
  if (!willing.length) return false;
  const accept = content.dragons.tempers.find((t) => t.id === d['temper'])!.courtAccept;
  const taken = ctx.rng().chance(accept);
  const name = d['name'] as string;
  const some = willing.slice(0, 3).map((p) => p['name'] as string);
  const names = list(willing.length > 3 ? [...some, `${willing.length - 3} more`] : some);
  const causes = [d['ask'] as number, d['order'] as number];
  const actors = willing.map((p) => p.id);
  if (!taken) {
    d['last'] = ctx.emit('dragon.spurned', { causes, actors, data: { name, names } });
    return false;
  }
  const goods = handOver(ctx, d);
  const line = ctx.emit('dragon.paid', { causes, actors, data: { name, names, goods } });
  d['last'] = line;
  if (!unwilling.length) return true;
  const why = [...new Set(unwilling.map((u) => u.trait))].map(
    (t) => content.traits.find((x) => x.id === t)?.name.toLowerCase() ?? t,
  );
  ctx.emit('dragon.unwilling', {
    causes: [line],
    actors: unwilling.map((u) => u.p.id),
    data: { names: list(unwilling.map((u) => u.p['name'] as string)), why: list(why) },
  });
  for (const u of unwilling) addMemory(ctx, u.p.id, content.dragon.memories.gave, line, 0);
  return true;
}

/** Unpaid: it takes what it came for, never a fine thing, and may burn a roof or rick with nobody
 * in it (one scorned or in a rage always does). */
function takeUnpaid(ctx: SystemContext, d: EntityRow): void {
  const { content } = ctx;
  const spurned = !!d['order'];
  const w = content.dragon.words;
  const goods = helpItself(ctx, d);
  const took = goods === w['nothing'] ? w['tookNone']! : fill(w['took']!, { goods });
  const line = ctx.emit('dragon.took', {
    causes: [d['last'] as number],
    data: { name: d['name'] as string, took },
  });
  d['last'] = line;
  const roof = ctx.rng().int(100) < dragonWay(content, d).roof;
  if (roof || spurned)
    dragonFire(ctx, { x: d['x'] as number, y: d['y'] as number }, d['name'] as string, line);
}

/** It takes to the air for home. */
export function goHome(d: EntityRow): void {
  Object.assign(d, { state: 'off', ask: 0, act: 0 });
}

/** Over the edge again: gone until its next day. */
export function gone(d: EntityRow): void {
  Object.assign(d, { state: 'away', x: -1, y: -1 });
}
