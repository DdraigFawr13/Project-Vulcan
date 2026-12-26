// A fire's minute (V-383 q2): the water line's buckets go to the thing nearest to being out; each
// burning thing out of time is lost; what stands within reach may catch, by its material and the
// weather, slower the more water comes. The first other place it reaches rings the fire bell.
import type { EntityRow } from '../core/index.ts';
import { addEntity, entityOf, tableOf } from '../entity/index.ts';
import { burnGoods, fallPlan, gapOf, rectOf } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { catchFire } from './begin.ts';
import { burningNow } from './tables.ts';
import {
  burnableParts,
  burnsOf,
  called,
  pileGoods,
  placeOf,
  skyNow,
  thingsNow,
  type Thing,
} from './things.ts';

const rectIn = (t: EntityRow) => rectOf(t);

/** The buckets (hundredths) that put `t` out now: few while it is small, all once it burns full. */
function needOf(ctx: SystemContext, t: EntityRow): number {
  const age = ctx.world.tick - (t['at'] as number);
  const grown = Math.min(1, 0.25 + age / ctx.content.blaze.line.grows);
  return Math.round(burnsOf(ctx.content, t['burn'] as string).quench * 100 * grown);
}

/** Throws `flow` buckets (hundredths) on the thing closest to being out. */
export function douse(ctx: SystemContext, blaze: EntityRow, flow: number): void {
  if (!flow) return;
  const left = (t: EntityRow) => needOf(ctx, t) - (t['wet'] as number);
  const t = burningNow(ctx.world).sort((a, b) => left(a) - left(b) || a.id - b.id)[0];
  if (!t) return;
  t['wet'] = (t['wet'] as number) + flow;
  blaze['buckets'] = (blaze['buckets'] as number) + flow;
  if (left(t) <= 0) end(ctx, t, 'quenched');
}

/** Thing `t` is out: burned to the end, or quenched. Quenched soon enough, a thatch still stands. */
function end(ctx: SystemContext, t: EntityRow, how: 'burned' | 'quenched'): void {
  const { world, content } = ctx;
  const b = content.blaze;
  const age = world.tick - (t['at'] as number);
  t['ended'] = how;
  const saved = how === 'quenched' && age <= b.saves;
  // What a fire put out late has eaten of what lies in it.
  const share = Math.min(1, age / burnsOf(content, t['burn'] as string).burns);
  if (t['what'] === 'roof') {
    if (saved) return;
    entityOf(world, 'house', t['ref'] as number)!['roof'] = '';
    t['goods'] = burnGoods(ctx, rectIn(t), ctx.rng());
    markBurnt(ctx, t);
  } else if (t['what'] === 'walls') {
    if (how === 'quenched') return;
    for (const p of burnableParts(world, content, t['ref'] as number))
      fallPlan(ctx, p, t['line'] as number);
    markBurnt(ctx, t);
  } else if (t['what'] === 'rick') {
    const flock = tableOf(world, 'flock').find((f) => f['pasture'] === t['ref']);
    const hay = (flock?.['hay'] as number) ?? 0;
    const lost = how === 'burned' ? hay : Math.floor(hay * share);
    if (flock) flock['hay'] = hay - lost;
    t['goods'] = lost;
  } else t['goods'] = burnGoods(ctx, rectIn(t), ctx.rng(), pileGoods(content), b.pile.burn * share);
}

/** Marks the house row a shell (a `burnt` row) until it is built again. */
function markBurnt(ctx: SystemContext, t: EntityRow): void {
  if (tableOf(ctx.world, 'burnt').some((r) => r['house'] === t['ref'])) return;
  addEntity(ctx.world, 'burnt', {
    ...{ house: t['ref'] as number, line: t['line'] as number, at: ctx.world.tick },
  });
}

/** Everything whose time is up burns out. Returns the house rows whose roof fell in. */
export function burnDown(ctx: SystemContext): EntityRow[] {
  const fell: EntityRow[] = [];
  for (const t of burningNow(ctx.world)) {
    // Taken down or stripped by a gale meanwhile: nothing left of it to burn.
    if (t['what'] === 'roof' && !entityOf(ctx.world, 'house', t['ref'] as number)?.['roof'])
      t['ended'] = 'quenched';
    else if (
      ctx.world.tick - (t['at'] as number) >=
      burnsOf(ctx.content, t['burn'] as string).burns
    ) {
      end(ctx, t, 'burned');
      if (t['what'] === 'roof') fell.push(t);
    }
  }
  return fell;
}

/** What stands within reach of the fire may catch, each once a fire; returns the places new to it. */
export function spread(ctx: SystemContext, blaze: EntityRow, flow: number): number[] {
  const { world, content } = ctx;
  const b = content.blaze;
  const all = tableOf(world, 'burning').filter((t) => t['blaze'] === blaze.id);
  const now = burningNow(world);
  if (!now.length) return [];
  const reach = world.systems['weather']?.['gale'] ? b.reach.gale : b.reach.still;
  const had = new Set(all.map((t) => `${t['what'] as string}${t['ref'] as number}`));
  const places = new Set(all.map((t) => placeOf(world, t)));
  const slow = 1 + (flow / 100) * b.line.damp;
  const fresh: number[] = [];
  for (const t of thingsNow(world, content)) {
    if (had.has(t.what + t.ref)) continue;
    const from = now
      .filter((f) => gapOf(rectIn(f), t) <= reach)
      .sort((x, y) => gapOf(rectIn(x), t) - gapOf(rectIn(y), t) || x.id - y.id)[0];
    if (!from) continue;
    const minutes = burnsOf(content, t.burn)[skyNow(world, t)];
    if (!minutes || !ctx.rng().chance(1 / (minutes * slow))) continue;
    const place = placeOf(world, t);
    if (places.has(place)) catchFire(ctx, blaze.id, t, from['line'] as number);
    else {
      places.add(place);
      fresh.push(catchFire(ctx, blaze.id, t, sayCaught(ctx, t, from)));
    }
  }
  return fresh;
}

/** The line for a place the fire has reached; two houses of one name are told apart. */
function sayCaught(ctx: SystemContext, t: Thing, from: EntityRow): number {
  const [a, b] = [from, t].map((x) => called(ctx.world, ctx.content, x));
  const what = a === b ? ctx.content.blaze.words['another']! : b!;
  return ctx.emit('blaze.spread', { causes: [from['line'] as number], data: { from: a!, what } });
}
