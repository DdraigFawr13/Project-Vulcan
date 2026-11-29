// 6D Slice 6 part 1 done-when (V-257): a cart swaps only what lies above the stock levels, and its
// line names both sides. No lever but the stock levels is used, and nobody is sent to trade.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { allLines, createSim, createWorld, step } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { haveOf, itemsAt, layItem, stockOf, storeOf, wantOf } from '../goods/index.ts';
import { cartComes } from './cart.ts';
import { marketSystem } from './system.ts';

type World = ReturnType<typeof createWorld>;

/** A free store tile, with `n` stone laid on it. */
function layStone(w: World, n: number): void {
  const tile = storeOf(w).find(
    (t) => !itemsAt(w, t['x'] as number, t['y'] as number, t['z'] as number).length,
  )!;
  layItem(w, {
    kind: 'stone',
    count: n,
    x: tile['x'],
    y: tile['y'],
    z: tile['z'],
    made: 0,
  } as never);
}

describe('the pedlar', () => {
  it('swaps only above the stock levels, the line naming both sides', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    stockOf(w, 'stone')!['level'] = 'some';
    layStone(w, 80);
    const goods = game.work.stock.map((s) => s.good);
    const before = new Map(goods.map((g) => [g, haveOf(w, game, g)]));
    cartComes(contextFor(w, sim, marketSystem));
    const line = allLines(w).find((e) => e.type === 'market.cart')!;
    expect(line.data['from']).toBe(game.town.market.pedlar.road);
    expect(line.data['took']).toMatch(/stone/);
    expect(line.data['left']).toMatch(/salt/);
    expect(line.data['held']).toContain('80 stone and keeps 50');
    for (const g of goods) {
      const keep = Math.min(before.get(g)!, wantOf(w, game, g));
      expect(haveOf(w, game, g), g).toBeGreaterThanOrEqual(keep);
    }
    expect(haveOf(w, game, 'stone')).toBeLessThan(80);
  });

  it('goes on with a line when nothing lies above the stock levels', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    for (const s of w.entities['stock'] ?? []) s['level'] = 'plenty';
    cartComes(contextFor(w, sim, marketSystem));
    const went = allLines(w).find((e) => e.type === 'market.cartWent')!;
    expect(went.data['why']).toBe(game.town.market.pedlar.none);
    expect(allLines(w).some((e) => e.type === 'market.cart')).toBe(false);
  });
});
