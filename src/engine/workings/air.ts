// Bad air and getting lost (V-193, V-272 q8). Far into a deep working the air goes bad: the
// digger's candle gutters (1 in `odds` a tile) and they turn back, and work within `reach` waits
// `hours`; one time in `faint` they faint first. Far from the shaft a miner may lose their light and be lost, more
// often with no candle in store; they wait where they stand (lost.ts). Both are decided as the
// tile is dug, from the digger's stream: a draw is made only past `far`.
import { pronouns, type EntityRow, type EngineContent, type WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { inStore, itemsOf } from '../goods/index.ts';
import { shaftsOf } from '../mine/index.ts';
import { addMemory } from '../needs/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { airOf, cheb, lostOf } from './tables.ts';

/** Whether work at `at` waits for bad air: air not yet cleared on its level within `reach`. */
export function foulAt(world: WorldState, content: EngineContent, at: Spot): boolean {
  const reach = content.seasons.under.air.reach;
  return airOf(world).some(
    (a) =>
      (a['until'] as number) > world.tick &&
      a['z'] === at.z &&
      cheb({ x: a['x'] as number, y: a['y'] as number }, { x: at.x, y: at.y }) <= reach,
  );
}

/** How far `at` lies from the foot of its metal shaft (0 for none, or a cellar's). */
function fromFoot(ctx: SystemContext, at: Spot, shaft: number): number {
  const s = shaftsOf(ctx.world).find((r) => r.id === shaft);
  if (!s || !ctx.content.features.some((f) => f.id === s['metal'])) return 0;
  return cheb({ x: s['x'] as number, y: s['y'] as number }, { x: at.x, y: at.y });
}

/** Daily: bad air that has cleared and the lost who are lost no more are forgotten (their lines
 * stay). */
export function clearDark(world: WorldState): void {
  const keep = (r: EntityRow) => r['state'] === 'lost' || (r['until'] as number) > world.tick;
  for (const t of ['air', 'lost']) world.entities[t] = (world.entities[t] ?? []).filter(keep);
}

/** Whether a candle lies in the stores. */
function candleHeld(world: WorldState, content: EngineContent): boolean {
  const kinds = new Set(content.lamp.candles.map((c) => c.item));
  return itemsOf(world).some(
    (i) =>
      !i['holder'] &&
      kinds.has(i['kind'] as string) &&
      inStore(world, i['x'] as number, i['y'] as number, i['z'] as number),
  );
}

/** `p` dug `at` under `line`: bad air there, or their light lost, as far from the shaft says. */
export function deepEnd(
  ctx: SystemContext,
  p: EntityRow,
  at: Spot,
  line: number,
  shaft: number,
): void {
  // Only in a sunk shaft's workings, dug for it: an adit's tunnel opens to the air.
  const far = p['plan'] === shaft ? fromFoot(ctx, at, shaft) : 0;
  const dial = ctx.content.seasons.under;
  if (!far || lostOf(ctx.world).some((r) => r['person'] === p.id)) return;
  const deep = at.z >= dial.air.level && far >= dial.air.far;
  if (deep && !foulAt(ctx.world, ctx.content, at) && ctx.rng().int(dial.air.odds) === 0)
    badAir(ctx, p, at, line, { shaft, far });
  else if (far >= dial.lost.far) lose(ctx, p, at, line, far);
}

/** The air goes bad: work there waits, and one time in `faint` the digger faints. */
function badAir(
  ctx: SystemContext,
  p: EntityRow,
  at: Spot,
  line: number,
  w: { shaft: number; far: number },
): void {
  const { world, content } = ctx;
  const dial = content.seasons.under.air;
  const name = p['name'] as string;
  const air = ctx.emit('mine.badAir', {
    causes: [line],
    actors: [p.id],
    data: { name, level: at.z, far: w.far, they: pronouns(p).they, hours: dial.hours },
  });
  addEntity(world, 'air', {
    ...at,
    shaft: w.shaft,
    until: world.tick + dial.hours * 60,
    line: air,
  });
  if (ctx.rng().int(dial.faint) !== 0) return;
  const fell = ctx.emit('mine.fainted', {
    causes: [air],
    actors: [p.id],
    data: { name, level: at.z },
  });
  addMemory(ctx, p.id, 'bad-air', fell);
}

/** One time in `odds` (a `dark`th of that with no candle in store) the digger loses their light. */
function lose(ctx: SystemContext, p: EntityRow, at: Spot, line: number, far: number): void {
  const { world, content } = ctx;
  const dial = content.seasons.under.lost;
  const lit = candleHeld(world, content);
  const odds = lit ? dial.odds : Math.max(1, Math.floor(dial.odds / dial.dark));
  if (ctx.rng().int(odds) !== 0) return;
  const why = lit
    ? 'a draught put out their candle'
    : 'there was no candle in the store to bring, and the stub they had burned out';
  const lost = ctx.emit('mine.lost', {
    causes: [line],
    actors: [p.id],
    data: { name: p['name'] as string, level: at.z, far, why },
  });
  addEntity(world, 'lost', {
    ...{ person: p.id, since: world.tick, state: 'lost', by: 0, line: lost, tried: 0 },
  });
  addMemory(ctx, p.id, 'lost-dark', lost);
  p['path'] = [];
}
