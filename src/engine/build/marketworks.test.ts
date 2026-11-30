// 6D Slice 6 part 2 (V-257): with the lord's market right, each market day brings the next work,
// its line citing the day: the green paved as a square, then the stalls, the cross, then a cart
// yard when the carts crowd it. No tile and no person is chosen by the player.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { allLines, createSim, createWorld, emit, step } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { furnitureOf } from './furniture.ts';
import { greenOf } from './ring.ts';
import { roadsOf } from './roads.ts';
import { buildSystem } from './system.ts';
import { CROSS, crossOf, planMarketWorks, STALL } from './marketworks.ts';

type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

/** A market day held now with `carts` carts; the next day, the build system looks. */
function marketDay(w: World, sim: Sim, carts = 3): number {
  const line = emit(w, sim.templates, 'market.day', {
    causes: [w.begunEvent],
    data: { carts: `${carts} carts`, places: 'here' },
  });
  Object.assign((w.systems['market'] ??= {}), { dayLine: line, dayCarts: carts });
  w.tick += 1440;
  planMarketWorks(contextFor(w, sim, buildSystem), greenOf(w));
  return line;
}

const builtAll = (w: World, kind: string) => {
  for (const f of furnitureOf(w)) if (f['kind'] === kind) f['state'] = 'built';
};

describe('what market days bring', () => {
  it('the square, the stalls, the cross and a cart yard, each citing a market day', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const ctx = contextFor(w, sim, buildSystem);
    planMarketWorks(ctx, greenOf(w));
    expect(lines(w, 'town.squarePlanned')).toHaveLength(0); // no right, no market day
    addEntity(w, 'lord', { name: 'Gunnil', title: 'Jarl', sex: 'm', reeve: 'Ulf', steps: [] });
    w.entities['lord']![0]!['market'] = w.begunEvent;
    const first = marketDay(w, sim);
    const [square] = lines(w, 'town.squarePlanned');
    expect(square!.causes).toEqual([first]);
    const row = roadsOf(w).find((r) => r['kind'] === 'square')!;
    // A day held while the square is still being laid is kept: the first stall cites it once
    // the square stands, the next morning, with no new market day.
    const held = marketDay(w, sim);
    expect(furnitureOf(w).filter((f) => f['kind'] === STALL)).toHaveLength(0);
    row['state'] = 'built';
    w.tick += 1440;
    planMarketWorks(contextFor(w, sim, buildSystem), greenOf(w));
    expect(lines(w, 'build.workWanted').at(-1)!.causes).toEqual([held]);
    for (let k = 1; k < game.town.market.works.stalls.n; k += 1) marketDay(w, sim);
    const stalls = furnitureOf(w).filter((f) => f['kind'] === STALL);
    expect(stalls).toHaveLength(3);
    // Each stall stands on the square, in a hole left in its paving (6D review q1).
    const g = greenOf(w);
    const { r } = game.town.market.works.square;
    for (const f of stalls)
      expect(
        Math.max(Math.abs((f['x'] as number) - g.x), Math.abs((f['y'] as number) - g.y)),
      ).toBeLessThanOrEqual(r);
    expect(lines(w, 'build.workWanted').at(-1)!.data['where']).toBe('on the square');
    builtAll(w, STALL);
    const crossDay = marketDay(w, sim);
    const wanted = lines(w, 'build.workWanted').at(-1)!;
    expect(wanted.causes).toEqual([crossDay]);
    expect(furnitureOf(w).some((f) => f['kind'] === CROSS)).toBe(true);
    builtAll(w, CROSS);
    expect(crossOf(w)).toBeDefined();
    marketDay(w, sim, 2);
    expect(lines(w, 'town.cartYardPlanned')).toHaveLength(0);
    const crowded = marketDay(w, sim, 3);
    expect(lines(w, 'town.cartYardPlanned')[0]!.causes).toEqual([crowded]);
  });
});
