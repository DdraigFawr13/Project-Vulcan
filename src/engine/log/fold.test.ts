// Folded alerts (V-391, V-426): a line is an alert once a day, the empty larder once a week while it
// lasts; the rest stay in the ledger and count for the recaps.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  createSim,
  createWorld,
  eatFrom,
  goodsSystem,
  itemsOf,
  layItem,
  removeEntity,
  TICKS_PER_DAY,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { FOOD_FOLD, foldOf } from './index.ts';

describe('folded alerts', () => {
  it('come once a day, or once in as many days as asked', () => {
    const ctx = { state: {} as Record<string, number>, world: { tick: 0 } };
    const on = (day: number, days?: number) => {
      ctx.world.tick = day * TICKS_PER_DAY;
      return foldOf(ctx, days ? 'week' : 'day', days);
    };
    expect([on(0), on(0), on(1)]).toEqual(['first', 'more', 'first']);
    expect([on(0, 7), on(6, 7), on(7, 7), on(8, 7)]).toEqual(['first', 'more', 'first', 'more']);
  });

  it('say the last of the food was eaten once a week, though every time is in the ledger', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'smoke/2');
    const ctx = contextFor(w, sim, goodsSystem);
    const eater = w.entities['person']![0]!;
    const alerts: number[] = [];
    for (let day = 0; day <= FOOD_FOLD; day++) {
      w.tick = day * TICKS_PER_DAY + 1;
      for (const i of [...itemsOf(w)]) removeEntity(w, 'item', i.id);
      const id = layItem(w, { kind: 'preserved', count: 1, x: 1, y: 1, z: 0, made: w.begunEvent });
      eatFrom(
        ctx,
        itemsOf(w).find((i) => i.id === id)!,
        eater,
      );
      const line = w.log.at(-1)!;
      expect(line.type).toBe('goods.foodGone');
      if (sim.notable(line)) alerts.push(day);
    }
    expect(alerts).toEqual([0, FOOD_FOLD]);
  });
});
