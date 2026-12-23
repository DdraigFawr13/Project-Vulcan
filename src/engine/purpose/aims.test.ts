// Phase 8P Slice 5 (V-417, V-418): at a season's turn the valley is offered at most three aims, each
// citing the line its state came from; one taken moves its levers, citing it, and puts them back at
// its end unless the player moved them since; it ends met, missed or let go; firewood's lever stays
// till spring; an ask taken up stays so; and an aim never moves a law the promise rests on.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  aimNow,
  aimOffers,
  allLines,
  createSim,
  createWorld,
  layItem,
  purposeSystem,
  restOf,
  settingOf,
  step,
  stockOf,
  submitCommand,
  TICKS_PER_DAY,
} from '../index.ts';
import { addAsk } from '../asks/index.ts';
import { contextFor } from '../sim/system.ts';

type World = ReturnType<typeof createWorld>;
const SEASON = 84 * TICKS_PER_DAY;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const level = (w: World, good: string) => stockOf(w, good)!['level'];

/** A valley on the first tick of `season` (1 summer, 2 autumn), its offers made. */
function valley(season: number) {
  const sim = createSim(content);
  const w = createWorld(sim, 'smoke/2');
  step(w, sim, 1);
  const ctx = contextFor(w, sim, purposeSystem);
  const at = (tick: number) => {
    w.tick = tick;
    purposeSystem.run!(ctx);
  };
  const turn = (n: number) => {
    w.tick = n * SEASON;
    ctx.emit('calendar.season', { data: { seasonName: 'A season' } });
    purposeSystem.run!(ctx);
  };
  const order = (kind: string, data: Record<string, string | number> = {}) => {
    submitCommand(w, { tick: w.tick + 1, kind, data });
    step(w, sim, 1);
  };
  /** The last minute of day `day`. */
  const night = (day: number) => at((day + 1) * TICKS_PER_DAY - 1);
  const give = (kind: string, count: number) =>
    layItem(w, { kind, count, ...restOf(w, content), made: w.begunEvent });
  return { sim, w, ctx, turn, order, night, give, turned: turn(season) };
}

describe("the season's aims", () => {
  it('are at most three, a group each, and every one cites a line', () => {
    const { w } = valley(2);
    const offers = aimOffers(w, content);
    expect(offers.length).toBeGreaterThan(1);
    expect(offers.length).toBeLessThanOrEqual(3);
    for (const o of offers) {
      expect(o.lines.length).toBeGreaterThan(0);
      for (const l of o.lines) expect(allLines(w).some((e) => e.id === l)).toBe(true);
      expect(`${o.name} ${o.why}`).not.toMatch(/[{}]|undefined/);
    }
    // They wait two weeks, then are gone.
    w.tick += 14 * TICKS_PER_DAY;
    expect(aimOffers(w, content)).toEqual([]);
  });

  it('taken, move their levers and put them back when met, firewood only at spring', () => {
    const { w, order, night, give } = valley(2);
    order('backAim', { aim: 'wood' });
    const [backed] = lines(w, 'aim.backed');
    expect(level(w, 'firewood')).toBe('plenty');
    expect(lines(w, 'goods.stockSet').at(-1)!.causes).toEqual([backed!.id]);
    expect(aimOffers(w, content)).toEqual([]);
    night(170);
    expect(aimNow(w, content)).toBeDefined();
    give('firewood', 60);
    night(171);
    expect(lines(w, 'aim.met')).toHaveLength(1);
    expect((w.entities['memory'] ?? []).some((m) => m['memory'] === 'aim-met')).toBe(true);
    expect(aimNow(w, content)).toBeUndefined();
    expect(level(w, 'firewood')).toBe('plenty');
    night(334);
    expect(level(w, 'firewood')).toBe('plenty');
    night(335);
    expect(level(w, 'firewood')).toBe('some');
  });

  it('missed at the season, or let go, say so; a lever the player moved since stays', () => {
    const missed = valley(1);
    missed.order('backAim', { aim: 'herbs' });
    missed.order('setStock', { good: 'herbs', level: 'none' });
    missed.night(166);
    expect(lines(missed.w, 'aim.missed')).toEqual([]);
    missed.night(167);
    expect(lines(missed.w, 'aim.missed')).toHaveLength(1);
    expect(level(missed.w, 'herbs')).toBe('none');
    missed.turn(2);
    expect(aimOffers(missed.w, content).map((o) => o.id)).not.toContain('herbs');
    const dropped = valley(1);
    dropped.order('backAim', { aim: 'herbs' });
    dropped.order('dropAim');
    expect(lines(dropped.w, 'aim.dropped')).toHaveLength(1);
    expect(level(dropped.w, 'herbs')).toBe('some');
    dropped.order('dropAim');
    expect(lines(dropped.w, 'command.refused')).toHaveLength(1);
  });

  it('take up an ask only for what lies in store, and it stays taken up', () => {
    const { w, ctx, turn, order, give } = valley(1);
    const ask = addAsk(ctx, {
      ...{ source: 'neighbour', asker: 'Dunholt', what: 'five bundles of herbs', good: 'herbs' },
      ...{ count: 5, cite: w.begunEvent, line: w.begunEvent, due: w.tick + 40 * TICKS_PER_DAY },
    });
    for (const i of w.entities['item']!.filter((x) => x['kind'] === 'herbs')) i['count'] = 1;
    turn(1);
    expect(aimOffers(w, content).map((o) => o.id)).not.toContain('ask');
    give('herbs', 5);
    turn(1);
    const offer = aimOffers(w, content).find((o) => o.id === 'ask')!;
    expect(offer.name).toBe('Give Dunholt five bundles of herbs');
    order('backAim', { aim: 'ask' });
    expect(ask['state']).toBe('taken');
    expect(ask['level']).toBe(1);
    order('dropAim');
    expect(ask['state']).toBe('taken');
  });

  it('never move a law the promise set or rests on', () => {
    const { w, turn } = valley(2);
    const ids = () => aimOffers(w, content).map((o) => o.id);
    expect(ids()).toContain('store');
    addEntity(w, 'promise', {
      ...{ kind: 'feasts', by: 0, line: w.begunEvent, at: 0, holder: 0, waits: 0, broken: 0 },
      ...{ cost: 0, brokeAt: 0, how: '', healed: 0, n: 0, last: 0, judged: 0, kept: 0 },
    });
    turn(2);
    expect(ids()).not.toContain('store');
    expect(settingOf(w, content, 'feasts').id).toBe('customary');
  });
});
