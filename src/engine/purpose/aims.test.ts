// Phase 8P Slice 5 (V-417, V-418): at a season's turn the valley is offered at most three aims, each
// citing the line its state came from; one taken moves its levers, citing it, and puts them back at
// its end unless the player moved them since; it ends met, missed or let go; an ask taken up stays so; and an aim never moves a law the promise rests on.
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
  settingOf,
} from '../index.ts';
import { addAsk } from '../asks/index.ts';
import { eatFrom } from '../goods/index.ts';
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

  describe('the store never runs empty this spring', () => {
    /** A spring with `days` days of food in store, and nothing else to eat. */
    const spring = (days: number) => {
      const v = valley(4);
      const food = v.w.entities['item']!.filter((i) => content.life.eat[i['kind'] as string]);
      v.w.entities['item'] = v.w.entities['item']!.filter((i) => !food.includes(i));
      const pile = v.give('turnips', days * content.strangers.draw.eat * alive(v.w).length);
      v.turn(4);
      const offered = () => aimOffers(v.w, content).find((o) => o.id === 'store');
      return { ...v, pile, offered };
    };
    const law = (w: World, id: string) => settingOf(w, content, id).id;

    it('is offered in a spring short of food, and holds two laws till the harvest', () => {
      const bar = content.purpose.aim.kinds.find((k) => k.id === 'store')!.food!;
      expect(spring(bar).offered()).toBeUndefined();
      expect(spring(0).offered()).toBeUndefined();
      expect(spring(1).offered()).toBeDefined();
      const { w, order, night, offered } = spring(bar - 1);
      expect(offered()!.why).toMatch(new RegExp(`^Days of food left: ${bar - 1},`));
      const was = [law(w, 'rations'), law(w, 'strangers')];
      order('backAim', { aim: 'store' });
      expect([law(w, 'rations'), law(w, 'strangers')]).toEqual(['short', 'closed']);
      night(5 * 84 - 2);
      expect(aimNow(w, content)).toBeDefined();
      night(5 * 84 - 1);
      expect(lines(w, 'aim.met')).toHaveLength(1);
      expect([law(w, 'rations'), law(w, 'strangers')]).toEqual(was);
    });

    it('is missed if the last food was eaten since, though the store has filled again', () => {
      const { w, ctx, order, night, give, pile } = spring(10);
      order('backAim', { aim: 'store' });
      const last = entityOf(w, 'item', pile)!;
      last['count'] = 1;
      eatFrom(ctx, last, alive(w)[0]!);
      const [gone] = lines(w, 'goods.foodGone');
      give('turnips', 500);
      expect(aimNow(w, content)!.now).toMatch(/but it ran empty since\.$/);
      night(5 * 84 - 1);
      expect(lines(w, 'aim.met')).toEqual([]);
      expect(lines(w, 'aim.missed')[0]!.causes).toContain(gone!.id);
    });

    it('is missed with nothing left to eat, though no last meal was seen', () => {
      const { w, order, night, pile } = spring(10);
      order('backAim', { aim: 'store' });
      w.entities['item'] = w.entities['item']!.filter((i) => i.id !== pile);
      night(5 * 84 - 1);
      expect(lines(w, 'aim.missed')).toHaveLength(1);
    });
  });

  it('are offered only when backing them can work', () => {
    const { w, turn, give } = valley(1);
    const ids = () => aimsFor(w, content).map((a) => a.def.id);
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
    // Anything whose levers all stand there already: clothes at Plenty.
    turn(2);
    expect(ids()).toContain('clothes');
    stockOf(w, 'clothes')!['level'] = 'plenty';
    expect(ids()).not.toContain('clothes');
  });

  it('taken, move their levers and put them back when met', () => {
    const { w, order, night, give } = valley(2);
    const was = level(w, 'clothes');
    expect(was).not.toBe('plenty');
    order('backAim', { aim: 'clothes' });
    const [backed] = lines(w, 'aim.backed');
    expect(level(w, 'clothes')).toBe('plenty');
    expect(lines(w, 'goods.stockSet').at(-1)!.causes).toEqual([backed!.id]);
    expect(aimOffers(w, content)).toEqual([]);
    // Counted on autumn's last day, so five sewn early do not end it.
    give('tunic', 5);
    night(170);
    expect(aimNow(w, content)).toBeDefined();
    expect(level(w, 'clothes')).toBe('plenty');
    night(251);
    expect(lines(w, 'aim.met')).toHaveLength(1);
    expect((w.entities['memory'] ?? []).some((m) => m['memory'] === 'aim-met')).toBe(true);
    expect(aimNow(w, content)).toBeUndefined();
    expect(level(w, 'clothes')).toBe(was);
  });

  it('counted on the last day: a store that ran down again by then is a miss', () => {
    const { w, order, night, give } = valley(2);
    order('backAim', { aim: 'clothes' });
    const pile = give('tunic', 5);
    night(170);
    expect(lines(w, 'aim.met')).toEqual([]);
    entityOf(w, 'item', pile)!['count'] = 1;
    night(251);
    expect(lines(w, 'aim.met')).toEqual([]);
    expect(lines(w, 'aim.missed')).toHaveLength(1);
  });

  it('missed at the season, or let go, say so; a lever the player moved since stays', () => {
    const missed = valley(2);
    missed.order('backAim', { aim: 'clothes' });
    missed.order('setStock', { good: 'clothes', level: 'none' });
    missed.night(250);
    expect(lines(missed.w, 'aim.missed')).toEqual([]);
    missed.night(251);
    expect(lines(missed.w, 'aim.missed')).toHaveLength(1);
    expect(level(missed.w, 'clothes')).toBe('none');
    // It rests till the same season a year on.
    const clothes = (n: number) => {
      missed.turn(n);
      return aimsFor(missed.w, content).some((a) => a.def.id === 'clothes');
    };
    missed.w.entities['aim']![0]!['until'] = 4 * SEASON;
    expect(clothes(6)).toBe(false);
    missed.w.entities['aim']![0]!['until'] = 3 * SEASON;
    expect(clothes(6)).toBe(true);
    const dropped = valley(2);
    const was = level(dropped.w, 'clothes');
    dropped.order('backAim', { aim: 'clothes' });
    dropped.order('dropAim');
    expect(lines(dropped.w, 'aim.dropped')).toHaveLength(1);
    expect(level(dropped.w, 'clothes')).toBe(was);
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
