// 6D Slice 6 part 1 done-when (V-257): a cart swaps only what lies above the stock levels, and its
// line names both sides. No lever but the stock levels is used, and nobody is sent to trade.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { allLines, createSim, createWorld, step } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { haveOf, itemsAt, layItem, stockOf, storeOf, wantOf } from '../goods/index.ts';
import { cartComes, nearOf, nextSource } from './cart.ts';
import { holdMarketDay } from './days.ts';
import { addEntity } from '../entity/index.ts';
import { strangersSystem } from '../band/index.ts';
import { marketSystem } from './system.ts';

type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;

/** A pedlar's cart comes now. */
function cart(w: World, sim: Sim): void {
  const ctx = contextFor(w, sim, marketSystem);
  cartComes(ctx, nextSource(ctx, game.town.market.pedlar.reach));
}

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
    cart(w, sim);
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

  it('keeps back the stone that waiting roads still need (6D review q1)', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    stockOf(w, 'stone')!['level'] = 'some';
    layStone(w, 80);
    const part = game.buildings.parts.find((p) => p.id === game.buildings.roads.part)!;
    expect(part.material).toBe('stone');
    for (let k = 0; k * part.cost < 30; k += 1)
      addEntity(w, 'plan', {
        ...{ part: part.id, x: 2 + k, y: 2, z: 0, have: 0, also: 0, work: -1, state: 'plan' },
        ...{ line: 0, done: 0, waited: 0, shut: 0, held: 0, house: 0 },
      });
    cart(w, sim);
    const line = allLines(w).find((e) => e.type.startsWith('market.cart'))!;
    expect(String(line.data['took'] ?? '')).not.toMatch(/stone/);
    expect(haveOf(w, game, 'stone')).toBe(80);
  });

  it('goes on with a line when nothing lies above the stock levels', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    for (const s of w.entities['stock'] ?? []) s['level'] = 'plenty';
    cart(w, sim);
    const went = allLines(w).find((e) => e.type === 'market.cartWent')!;
    expect(went.data['why']).toBe(game.town.market.pedlar.none);
    expect(allLines(w).some((e) => e.type === 'market.cart')).toBe(false);
  });
});

describe('market days', () => {
  it('brings the carts with the right, and now and then a traveller who asks to stay', () => {
    const m = game.town.market;
    const always = {
      ...game,
      town: { ...game.town, market: { ...m, day: { ...m.day, stay: 100 } } },
    };
    const sim = createSim(always);
    const w = createWorld(sim, 'smoke/2');
    step(w, sim, 60);
    const ctx = contextFor(w, sim, marketSystem);
    addEntity(w, 'lord', { name: 'Gunnil', title: 'Jarl', sex: 'm', reeve: 'Ulf', steps: [] });
    w.entities['lord']![0]!['market'] = w.begunEvent;
    holdMarketDay(ctx);
    const day = allLines(w).find((e) => e.type === 'market.day')!;
    expect(day.causes).toEqual([w.begunEvent]);
    const carts = allLines(w).filter((e) => /^market\.cart/.test(e.type));
    expect(carts.length).toBe(Math.min(m.day.carts, nearOf(ctx, m.day.reach).length));
    for (const c of carts) expect(c.causes).toContain(day.id);
    strangersSystem.run!(contextFor(w, sim, strangersSystem));
    const comer = (w.entities['person'] ?? []).find((p) => p['status'] === 'stranger')!;
    expect(comer['reason']).toBe(game.strangers.market);
    expect(comer['arrived']).toBe(day.id);
  });
});
