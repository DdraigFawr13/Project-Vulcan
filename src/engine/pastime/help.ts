// Pastimes with others (6U Slice 2, V-273 q4): tending a sown field (a little more at its harvest,
// build blight.ts, nothing new on the map), lending a neighbour a hand at their felling or
// quarrying (their work goes a minute faster for each minute beside them), and visiting a friend
// who is free (time together: closeness and company, family.json `leisure`).
import { cheb, type EntityRow, type WorldState } from '../core/index.ts';
import { alive, personOf } from '../entity/index.ts';
import { fieldTiles as tilesOf, greenOf, liveFields } from '../build/index.ts';
import { bondsOf, grown, otherOf } from '../family/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { goBeside, practise, spotOf, walkTo } from '../band/index.ts';
import { afield, skillFor } from './pick.ts';

/** Free for a visit: awake, at leisure or idle, on the surface. */
const FREE = new Set(['', 'relax', 'pastime']);

/** The tile of a field, `i`, as a spot. */
const spotAt = (world: WorldState, i: number) => ({
  x: i % world.map.width,
  y: Math.floor(i / world.map.width),
  z: 0,
});

/** Sets off for the nearest sown field within `reach` of the green. */
export function startTend(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const green = greenOf(world);
  const here = spotOf(p);
  const sown = liveFields(world)
    .filter((f) => f['state'] === 'sown')
    .map((f) => ({ f, at: spotAt(world, tilesOf(f)[0]!) }))
    .filter(({ at }) => cheb(at, green) <= content.pastimes.reach)
    .sort((a, b) => cheb(a.at, here) - cheb(b.at, here) || a.f.id - b.f.id);
  const { f } = sown[0] ?? {};
  if (!f) return false;
  const tiles = tilesOf(f);
  const to = spotAt(world, tiles[ctx.rng().int(tiles.length)]!);
  if (!walkTo(ctx, p, to)) return false;
  p['pastAt'] = f.id;
  return true;
}

/** A minute tending: the field counts it while still sown. */
export function tending(ctx: SystemContext, p: EntityRow, line: number): boolean {
  if ((p['path'] as number[]).length) return true;
  const f = liveFields(ctx.world).find((r) => r.id === p['pastAt']);
  if (!f || f['state'] !== 'sown') return false;
  f['tended'] = ((f['tended'] as number) ?? 0) + 1;
  practise(ctx, p, skillFor(ctx, 'tend'), line);
  return true;
}

/** The nearest grown-up at work the hand helps with (`hand.jobs`), standing at it. */
export function startHand(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const def = content.pastimes.hand;
  const here = spotOf(p);
  const busy = alive(world)
    .filter(
      (q) =>
        q.id !== p.id &&
        q['doing'] === 'work' &&
        def.jobs.includes(q['job'] as string) &&
        !(q['path'] as number[]).length &&
        q['z'] === 0 &&
        cheb(spotOf(q), here) <= def.reach,
    )
    .sort((a, b) => cheb(spotOf(a), here) - cheb(spotOf(b), here) || a.id - b.id);
  const q = busy[0];
  if (!q || !goBeside(ctx, p, q['x'] as number, q['y'] as number)) return false;
  p['pastAt'] = q.id;
  return true;
}

/** A minute's hand: beside them, a minute off their work; false once they stop or move on. */
export function helping(ctx: SystemContext, p: EntityRow): boolean {
  if ((p['path'] as number[]).length) return true;
  const q = personOf(ctx.world, p['pastAt']);
  const jobs = ctx.content.pastimes.hand.jobs;
  if (!q || q['doing'] !== 'work' || !jobs.includes(q['job'] as string)) return false;
  if (cheb(spotOf(q), spotOf(p)) > 1) return goBeside(ctx, p, q['x'] as number, q['y'] as number);
  if ((q['work'] as number) > 1) q['work'] = (q['work'] as number) - 1;
  return true;
}

/** Their closest friend who is free and within `visit.reach`, else none. */
function friendOf(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const here = spotOf(p);
  const mine = bondsOf(world)
    .filter((b) => b['a'] === p.id || b['b'] === p.id)
    .sort((a, b) => (b['close'] as number) - (a['close'] as number) || a.id - b.id);
  for (const b of mine) {
    const q = personOf(world, otherOf(b, p.id));
    if (!q || q['status'] !== 'alive' || !grown(world, content, q)) continue;
    if (!FREE.has(q['doing'] as string) || afield(ctx, q) || q['z'] !== 0) continue;
    if (cheb(spotOf(q), here) <= content.pastimes.visit.reach) return q;
  }
  return undefined;
}

/** Sets off to a free friend. */
export function startVisit(ctx: SystemContext, p: EntityRow): boolean {
  const q = friendOf(ctx, p);
  if (!q || !goBeside(ctx, p, q['x'] as number, q['y'] as number)) return false;
  p['pastAt'] = q.id;
  return true;
}

/** A minute's visit: kept beside the friend while they are free. */
export function visiting(ctx: SystemContext, p: EntityRow): boolean {
  if ((p['path'] as number[]).length) return true;
  const q = personOf(ctx.world, p['pastAt']);
  if (!q || q['status'] !== 'alive' || !FREE.has(q['doing'] as string) || afield(ctx, q))
    return false;
  if (cheb(spotOf(q), spotOf(p)) <= 1 || (ctx.world.tick + p.id) % 10 !== 0) return true;
  return goBeside(ctx, p, q['x'] as number, q['y'] as number);
}
