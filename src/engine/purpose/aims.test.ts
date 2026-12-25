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
  aimsFor,
  alive,
  allLines,
  createSim,
  createWorld,
  entityOf,
  layItem,
  purposeSystem,
  restOf,
  step,
  stockOf,
  submitCommand,
  TICKS_PER_DAY,
  wantedOf,
  wantOf,
} from '../index.ts';
import { addAsk } from '../asks/index.ts';
import { pull } from './levers.ts';
import { readingOf } from './measures.ts';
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

  it('ask firewood and herbs by the head, and gather to it past what Plenty keeps', () => {
    const { w, turn, order, night } = valley(2);
    const five = alive(w).length;
    const asks = () => aimOffers(w, content).find((o) => o.id === 'wood')!.name;
    expect(asks()).toBe(`${12 * five} firewood before the snow`);
    for (let k = 0; k < 5; k++) addEntity(w, 'person', { ...alive(w)[0]! });
    turn(2);
    const of = 12 * (five + 5);
    expect(asks()).toBe(`${of} firewood before the snow`);
    order('backAim', { aim: 'wood' });
    expect(wantOf(w, content, 'firewood')).toBe(of);
    // What is gathered past the plate cites the aim, not the plate.
    expect(wantedOf(w, content, 'firewood').line).toBe(lines(w, 'aim.backed')[0]!.id);
    // The player's own level stands, and once the aim is over the plate is all it keeps.
    order('setStock', { good: 'firewood', level: 'some' });
    expect(wantOf(w, content, 'firewood')).toBe(20);
    order('setStock', { good: 'firewood', level: 'plenty' });
    night(251);
    expect(wantOf(w, content, 'firewood')).toBe(60);
  });

  it('are offered only when backing them can work', () => {
    const { w, turn, give } = valley(1);
    const ids = () => {
      turn(1);
      return aimsFor(w, content).map((a) => a.def.id);
    };
    const reads = (id: string) =>
      readingOf(
        w,
        content,
        content.purpose.aim.kinds.find((k) => k.id === id)!,
      ).open;
    // A tavern: only once the first harvest home is eaten, for none is planned before it.
    (w.systems['town'] ??= {})['stage'] = 1;
    expect(reads('tavern')).toBe(false);
    addEntity(w, 'feast', { eaten: 1, couple: [], holy: 0, line: w.begunEvent });
    expect(reads('tavern')).toBe(true);
    // Spears: only with a hall, a forge and the metal for them.
    w.log.push({ ...w.log.at(-1)!, id: w.log.at(-1)!.id + 1, type: 'wild.attacked' });
    expect(reads('arms')).toBe(false);
    addEntity(w, 'house', { x: 0, y: 0, w: 4, h: 4, hall: 1, state: 'built' });
    addEntity(w, 'furniture', { kind: 'forge', x: 1, y: 1, z: 0, state: 'built' });
    expect(reads('arms')).toBe(false);
    give('iron-ingot', 2);
    give('charcoal', 2);
    expect(reads('arms')).toBe(true);
    // Anything whose levers all stand there already: herbs at Plenty that keeps all it asks.
    expect(ids()).toContain('herbs');
    stockOf(w, 'herbs')!['level'] = 'plenty';
    expect(ids()).not.toContain('herbs');
  });

  it('taken, move their levers and put them back when met, firewood only at spring', () => {
    const { w, order, night, give } = valley(2);
    order('backAim', { aim: 'wood' });
    const [backed] = lines(w, 'aim.backed');
    expect(level(w, 'firewood')).toBe('plenty');
    expect(lines(w, 'goods.stockSet').at(-1)!.causes).toEqual([backed!.id]);
    expect(aimOffers(w, content)).toEqual([]);
    // Counted on autumn's last day, so sixty stacked early do not end it.
    give('firewood', 60);
    night(170);
    expect(aimNow(w, content)).toBeDefined();
    night(251);
    expect(lines(w, 'aim.met')).toHaveLength(1);
    expect((w.entities['memory'] ?? []).some((m) => m['memory'] === 'aim-met')).toBe(true);
    expect(aimNow(w, content)).toBeUndefined();
    expect(level(w, 'firewood')).toBe('plenty');
    night(334);
    expect(level(w, 'firewood')).toBe('plenty');
    night(335);
    expect(level(w, 'firewood')).toBe('some');
  });

  it('counted on the last day: a store that ran down again by then is a miss', () => {
    const { w, order, night, give } = valley(2);
    order('backAim', { aim: 'wood' });
    const pile = give('firewood', 60);
    night(170);
    expect(lines(w, 'aim.met')).toEqual([]);
    entityOf(w, 'item', pile)!['count'] = 1;
    night(251);
    expect(lines(w, 'aim.met')).toEqual([]);
    expect(lines(w, 'aim.missed')).toHaveLength(1);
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
    // It rests till the same season a year on.
    const herbs = (n: number) => {
      missed.turn(n);
      return aimsFor(missed.w, content).some((a) => a.def.id === 'herbs');
    };
    missed.w.entities['aim']![0]!['until'] = 3 * SEASON;
    expect(herbs(5)).toBe(false);
    missed.w.entities['aim']![0]!['until'] = 2 * SEASON;
    expect(herbs(5)).toBe(true);
    const dropped = valley(1);
    dropped.order('backAim', { aim: 'herbs' });
    dropped.order('dropAim');
    expect(lines(dropped.w, 'aim.dropped')).toHaveLength(1);
    expect(level(dropped.w, 'herbs')).toBe('some');
    dropped.order('dropAim');
    expect(lines(dropped.w, 'command.refused')).toHaveLength(1);
  });

  it('take up an ask only for what lies in store, and it stays taken up', () => {
    const { w, ctx, turn, order, night, give } = valley(1);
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
    // Given, it says so of what was given.
    Object.assign(ask, { state: 'done', got: 0 });
    night(90);
    expect(lines(w, 'aim.met')[0]!.data['now']).toBe('5 of 5 set apart.');
  });

  it('are no longer offered once met, and never lower a lever that asks for more', () => {
    const { w, ctx, give, turn } = valley(3);
    // An iron seam found, so there is something to smelt.
    w.map.places.push({
      ...w.map.places[0]!,
      ...{ kind: 'seam', what: 'iron', line: w.begunEvent },
    });
    turn(3);
    const ids = () => aimOffers(w, content).map((o) => o.id);
    expect(ids()).toContain('iron');
    give('iron-ingot', 10);
    expect(ids()).not.toContain('iron');
    stockOf(w, 'spears')!['level'] = 'plenty';
    const { levers } = content.purpose.aim.kinds.find((k) => k.id === 'arms')!;
    const moved = pull(ctx, levers, w.begunEvent);
    expect(moved.map((m) => m.id)).toEqual(['militia', 'defence']);
    expect(level(w, 'spears')).toBe('plenty');
  });

  it('name levers, settings and goods the content has', () => {
    const { promise, aim } = content.purpose;
    const law = (id: string, setting: string) =>
      content.laws.laws.find((l) => l.id === id)?.settings.some((s) => s.id === setting);
    for (const k of promise.kinds) {
      for (const s of k.sets) expect(law(s.law, s.to), `${k.id} ${s.law}`).toBe(true);
      for (const [id, to] of Object.entries(k.breaks))
        for (const s of to) expect(law(id, s), `${k.id} ${id} ${s}`).toBe(true);
      const { custom } = k.from;
      if (custom) expect(law(custom.law, custom.is)).toBe(true);
      const known = [...k.tally.lines, ...(k.waits ? [k.waits] : [])];
      for (const t of known)
        expect(
          content.events.some((e) => e.id === t),
          t,
        ).toBe(true);
    }
    for (const { id, to, lever, unless } of aim.kinds.flatMap((k) => k.levers))
      for (const s of [to, ...(unless ?? [])]) {
        const stock = content.work.stock.find((x) => x.good === id);
        if (lever === 'law') expect(law(id, s), id).toBe(true);
        if (lever === 'stock')
          expect(
            stock?.levels.some((l) => l.id === s),
            id,
          ).toBe(true);
      }
  });

  it('never move a law the promise set or rests on', () => {
    const { w, turn } = valley(2);
    const ids = () => aimOffers(w, content).map((o) => o.id);
    expect(ids()).toContain('pupil');
    addEntity(w, 'promise', {
      ...{ kind: 'craft', by: 0, line: w.begunEvent, at: 0, holder: 0, waits: 0, broken: 0 },
      ...{ cost: 0, brokeAt: 0, how: '', healed: 0, n: 0, last: 0, judged: 0, kept: 0 },
    });
    turn(2);
    expect(ids()).not.toContain('pupil');
  });
});
