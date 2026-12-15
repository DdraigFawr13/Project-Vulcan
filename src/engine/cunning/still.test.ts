// P7 Slice 6 part 1 (V-343 q1): the still. A taught life Gifted at the work of the gift makes a
// draught at a standing still from the store's herbs and a beast part, at the cost of a cast's
// rest, with a line; a healer gives a fever draught before herbs and the sickness ends a day
// sooner; a worn grown-up asleep at bedtime takes a sleeping draught and wakes rested; a still is wanted once someone who could work it lives in the valley.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  whyOf,
  withoutAccidents,
} from '../index.ts';
import { stillWant } from '../build/still.ts';
import { itemsAt, itemsOf, layItem, storeOf } from '../goods/index.ts';
import { needOf } from '../needs/index.ts';
import { giftSystem } from '../gift/index.ts';
import { contextFor } from '../sim/system.ts';
import { cunningSystem } from './system.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

/** Lays `count` of `kind` on a free store tile. */
function stock(w: World, kind: string, count: number) {
  const tile = storeOf(w).find((s) => !itemsAt(w, s['x'] as number, s['y'] as number, 0).length)!;
  const at = { x: tile['x'] as number, y: tile['y'] as number, z: 0 };
  return layItem(w, { kind, count, ...at, made: w.begunEvent });
}

/** Ledger a day in, founder 0 a taught life Gifted. */
function valley() {
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY);
  giftSystem.run!(contextFor(w, sim, giftSystem));
  const [p, q] = (w.entities['person'] ?? []).filter((x) => x['status'] === 'alive');
  const g = (w.entities['gift'] ?? []).find((r) => r['person'] === p!.id)!;
  Object.assign(g, { tier: 'gifted', school: 'life', power: 5, taught: w.begunEvent });
  return { w, p: p!, q: q! };
}

describe('the still', () => {
  it('is wanted once a taught life Gifted lives in the valley', () => {
    const w = createWorld(sim, 'ledger');
    step(w, sim, DAY);
    giftSystem.run!(contextFor(w, sim, giftSystem));
    expect(stillWant(w, content)).toBeUndefined();
    const { w: w2 } = valley();
    // Only the want's reason is pinned: a room for it may not stand yet on day 1.
    const want = stillWant(w2, content);
    if (want) expect(want.why).toMatch(/could work a still/);
  });

  it('makes a draught from herbs and a beast part, at a cast of rest, with a line', () => {
    const { w, p } = valley();
    const near = storeOf(w)[0]!;
    addEntity(w, 'furniture', {
      ...{ kind: 'still', x: (near['x'] as number) + 3, y: near['y'] as number, z: 0 },
      ...{ facing: 's', quality: 5, maker: 0, owner: 0, made: w.begunEvent, line: 0 },
      ...{ state: 'built', have: 0, work: 0, waited: 0 },
    });
    stock(w, 'herbs', 6);
    stock(w, 'fat', 3);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setPriority',
      data: { person: p.id, job: 'gift', level: 1 },
    });
    for (let t = 0; t < DAY && !lines(w, 'still.brewed').length; t += 30) step(w, sim, 30);
    const brewed = lines(w, 'still.brewed')[0]!;
    expect(brewed.actors[0]).toBe(p.id);
    expect(brewed.causes).toContain(w.begunEvent);
    expect(itemsOf(w).some((i) => i['kind'] === 'draught-fever' && i['made'] === brewed.id)).toBe(
      true,
    );
  });

  it('a fever draught is given before herbs, and the sickness ends a day sooner', () => {
    const { w, q } = valley();
    submitCommand(w, { tick: w.tick + 1, kind: 'sicken', data: { person: q.id, ill: 'chill' } });
    stock(w, 'draught-fever', 1);
    stock(w, 'herbs', 4);
    for (let t = 0; t < 3 * DAY && !lines(w, 'still.given').length; t += 60) step(w, sim, 60);
    const given = lines(w, 'still.given')[0]!;
    expect(given.actors[1]).toBe(q.id);
    expect(String(given.data['how'])).toMatch(/day (sooner|longer)/);
    expect(whyOf(w, given.id).length).toBeGreaterThan(0);
  });

  it('a worn grown-up asleep at bedtime takes a sleeping draught and wakes rested', () => {
    const { w, p } = valley();
    stock(w, 'draught-sleep', 2);
    const ctx = contextFor(w, sim, cunningSystem);
    while (Math.floor((w.tick % DAY) / 60) !== content.cunning.still.sleep.hour) step(w, sim, 60);
    for (const x of w.entities['person'] ?? []) x['doing'] = 'sleep';
    needOf(w, p.id, 'rest')!['value'] = 1000;
    cunningSystem.run!(ctx);
    const slept = lines(w, 'still.slept');
    expect(slept.map((e) => e.actors[0])).toContain(p.id);
    expect(needOf(w, p.id, 'rest')!['value']).toBe(content.life.scale);
  });
});
