// P5.6, P5.8 done-when: a mining injury is carried to bed and treated, and a death is logged
// with its causes and buried. Risk is raised in content so the events come on the first days.
import { describe, expect, it } from 'vitest';
import { content as game, type Content } from '../../content/index.ts';
import {
  createSim,
  createWorld,
  step,
  submitCommand,
  whyOf,
  withoutAccidents,
  type WorldState,
} from '../index.ts';
import { inStore, itemsOf, layItem, storeOf } from '../goods/index.ts';
import { memoriesOf, needOf } from '../needs/index.ts';
import { bodyOf, dailyChance, openWounds, woundsOf } from './index.ts';
import { festerChance } from './heal.ts';

const DAY = 1440;
const h = game.health;
const only = (id: string) => h.severities.map((s) => ({ ...s, share: s.id === id ? 100 : 0 }));

/** Every minute in a shaft is a fall, and a fall is a deep break to the left leg. */
const falls: Content = {
  ...game,
  // No whittler's nick (6U Slice 2): the first hurt is the fall.
  pastimes: { ...game.pastimes, mishap: { ...game.pastimes.mishap, nick: 0, animal: 0 } },
  health: {
    ...h,
    severities: only('deep'),
    accidents: [
      {
        ...h.accidents.find((a) => a.id === 'shaft-fall')!,
        perHour: 50_000_000,
        parts: ['left-leg'],
      },
    ],
  },
};

/** No accidents; a grave wound always bleeds out. */
const mortal: Content = {
  ...withoutAccidents(game),
  health: {
    ...h,
    accidents: [],
    severities: h.severities.map((s) => (s.id === 'grave' ? { ...s, mortal: 100 } : s)),
  },
};

const send = (world: WorldState, kind: string, data: Record<string, string | number>) =>
  submitCommand(world, { tick: world.tick + 1, kind, data });

const people = (world: WorldState) => world.entities['person']!;
const lines = (world: WorldState, type: string) => world.log.filter((e) => e.type === type);
const traces = (world: WorldState, from: number, to: number) =>
  whyOf(world, from).some((c) => c.event.id === to);

describe('health', () => {
  it('spreads a chance over days without powers: 1 in 4 over 7 days is about 4% a day', () => {
    expect(dailyChance(25, 7)).toBeGreaterThan(40_000);
    expect(dailyChance(25, 7)).toBeLessThan(40_500);
    expect(dailyChance(0, 7)).toBe(0);
  });

  it('halves the chance a deep wound festers while it is dressed with herbs', () => {
    const world = createWorld(createSim(game), 'smoke');
    world.tick = 5 * DAY;
    const wound = { kind: 'cut', severity: 'deep', bound: 2, dressed: world.tick, herbed: 0 };
    const row = (extra: object) => ({ id: 1, ...wound, ...extra }) as never;
    const plain = festerChance({ world, content: game }, row({}));
    expect(plain).toBe(20);
    expect(festerChance({ world, content: game }, row({ herbed: world.tick - DAY }))).toBe(10);
    // Three days on, the herbs have worn off.
    expect(festerChance({ world, content: game }, row({ herbed: world.tick - 3 * DAY }))).toBe(20);
  });

  it('cuts the chance a washed wound festers, and washes a dressed wound with store soap (V-135)', () => {
    const world = createWorld(createSim(game), 'smoke');
    world.tick = 5 * DAY;
    const row = (washed: number) =>
      ({ id: 1, kind: 'cut', severity: 'deep', bound: 2, dressed: world.tick, washed }) as never;
    const plain = festerChance({ world, content: game }, row(0));
    expect(festerChance({ world, content: game }, row(1))).toBe(
      Math.floor((plain * game.lamp.chandler.soap.fester) / 100),
    );
    expect(plain).toBeGreaterThan(festerChance({ world, content: game }, row(1)));
    // A healer dressing the wound uses one soap from the store and marks it washed. Dressing is
    // low on the Work sheet, so it waits for a free hand: kiln's first dressing comes 37 hours
    // after the cut (6U Slice 2 pastimes; smoke's came at 66 hours before, and none in 72 now;
    // five of ten seeds dress within 72 hours, as six did before).
    const sim = createSim(withoutAccidents(game));
    const w = createWorld(sim, 'kiln');
    // The whole valley known (V-205): this test is not about known land.
    w.map.known.fill(1);
    const slot = storeOf(w)[0]!;
    const at = { x: slot['x'] as number, y: slot['y'] as number, z: slot['z'] as number };
    layItem(w, { kind: 'soap', count: 2, ...at, made: 0 }, {});
    step(w, sim, DAY / 2);
    send(w, 'hurt', { person: people(w)[1]!.id, part: 'left-arm', severity: 'deep' });
    step(w, sim, 3 * DAY);
    const washed = woundsOf(w).filter((x) => x['washed']);
    expect(washed).toHaveLength(1);
    const left = itemsOf(w).filter((i) => i['kind'] === 'soap');
    expect(left.reduce((n, i) => n + (i['count'] as number), 0)).toBe(1);
  });

  it('dresses a fresh deep wound with a herb from the store, once in the ledger', () => {
    const sim = createSim(withoutAccidents(game));
    // kiln: see the soap test above for the seed.
    const world = createWorld(sim, 'kiln');
    // The whole valley known (V-205): this test is not about known land.
    world.map.known.fill(1);
    const stack = () =>
      itemsOf(world).filter(
        (i) =>
          i['kind'] === 'herbs' &&
          inStore(world, i['x'] as number, i['y'] as number, i['z'] as number),
      );
    const slot = storeOf(world)[0]!;
    layItem(
      world,
      {
        kind: 'herbs',
        count: 5,
        x: slot['x'] as number,
        y: slot['y'] as number,
        z: slot['z'] as number,
        made: 0,
      },
      {},
    );
    step(world, sim, DAY / 2);
    const p = people(world)[1]!;
    send(world, 'hurt', { person: p.id, part: 'left-arm', severity: 'deep' });
    step(world, sim, 3 * DAY);
    const herbed = lines(world, 'health.herbed');
    expect(herbed).toHaveLength(1);
    expect(herbed[0]!.data['wound']).toMatch(/arm/);
    expect(stack().reduce((n, i) => n + (i['count'] as number), 0)).toBeLessThan(5);
    expect(lines(world, 'health.noHerbs')).toHaveLength(0);
  });

  it('brings someone hungry abed enough to fill them in one trip, not a handful each walk', () => {
    const sim = createSim(withoutAccidents(game));
    const world = createWorld(sim, 'smoke');
    step(world, sim, DAY / 2);
    const p = people(world)[1]!;
    send(world, 'hurt', { person: p.id, part: 'left-leg', severity: 'deep' });
    step(world, sim, 6 * 60);
    expect(bodyOf(world, p.id)?.['down']).toBeTruthy();
    const food = needOf(world, p.id, 'food')!;
    food['value'] = 2000;
    let trips = 0;
    let feeding = false;
    for (let m = 0; m < 8 * 60; m += 1) {
      step(world, sim, 1);
      const now = people(world).some((q) => q['job'] === 'feed' && q['plan'] === p.id);
      if (now && !feeding) trips += 1;
      feeding = now;
    }
    expect(trips).toBe(1);
    expect(food['value'] as number).toBeGreaterThan(game.life.scale - 4000);
  });

  it('carries a miner who fell in the shaft to bed and binds the break, each line back to the fall', () => {
    // The first seed whose miner takes up a shaft within 16 days (VR-24; since 5B Bundle 3 cooks
    // take a hand, and tallow's sinker starts later; since knapping, V-195, tallow's miner falls on day 14).
    // With walking at 70% (V-270) tallow, smoke and kiln have none in 30 days and anvil's is on
    // day 17; gwerin's is on day 9 (searched 13 seeds 2026-11-30). Since pastimes (6U Slice 2)
    // gwerin's healer falls in the same shaft an hour after binding, and the first faller waits;
    // crow's miner falls on day 4 and is carried and bound, as are glen's and gwerin/2's (searched
    // 11 seeds 2026-12-02). Since the divergence pass (#329, 2026-12-14) crow, glen and tallow have
    // no fall in 16 days and cost 4 s each (CI timeout, VR-25); gwerin/2 falls on day 4 and is
    // bound within the hour, glen/1 on day 10 (searched 9 seeds), so gwerin/2 leads.
    const sim = createSim(falls);
    let world: WorldState | undefined;
    for (const seed of ['gwerin/2', 'glen/1']) {
      world = createWorld(sim, seed);
      send(world, 'setStock', { good: 'iron-ingot', level: 'some' });
      for (let d = 0; d < 16 && !lines(world, 'health.hurt').length; d += 1) step(world, sim, DAY);
      if (lines(world, 'health.hurt').length) break;
    }
    if (!world) throw new Error('no seed');
    const hurt = lines(world, 'health.hurt')[0]!;
    expect(hurt, 'a fall within 16 days').toBeDefined();
    expect(hurt.data['what']).toBe('fell in the shaft');
    // The fall cites the miner taking up the shaft.
    expect(world.log.find((e) => e.id === hurt.causes[0])?.type).toMatch(/^work\.tookUp/);
    const p = people(world).find((q) => q.id === hurt.actors[0])!;
    const lineFor = (type: string) => lines(world, type).find((e) => e.actors[1] === p.id);
    // Hour by hour, up to two days (half a day was enough before knapping, V-195).
    for (let h = 0; h < 48 && !(lineFor('health.carried') && lineFor('health.bound')); h += 1)
      step(world, sim, DAY / 24);
    const carried = lineFor('health.carried')!;
    const bound = lineFor('health.bound')!;
    expect(carried).toBeDefined();
    expect(bound).toBeDefined();
    expect(traces(world, carried.id, hurt.id)).toBe(true);
    expect(traces(world, bound.id, hurt.id)).toBe(true);
    // Abed: lying on the bed they were carried to, the break bound by a healer.
    const body = bodyOf(world, p.id)!;
    expect(body['down']).toBe(1);
    expect(body['bed']).toBeGreaterThan(0);
    expect(p['doing']).toBe('hurt');
    expect(openWounds(world, p.id).every((w) => w['bound'] === 2)).toBe(true);
  });

  it('logs a death with its causes, lays out a burial ground and buries the dead with mourners', () => {
    const sim = createSim(mortal);
    const world = createWorld(sim, 'smoke');
    step(world, sim, DAY / 2);
    const p = people(world)[2]!;
    send(world, 'hurt', { person: p.id, part: 'body', severity: 'grave' });
    for (let k = 0; k < 24 && p['status'] === 'alive'; k += 1) step(world, sim, 60);
    const died = lines(world, 'health.died')[0]!;
    expect(died, 'bled out within a day').toBeDefined();
    expect(died.data['cause']).toMatch(/bled to death/);
    const hurt = lines(world, 'health.hurt')[0]!;
    expect(died.causes).toContain(hurt.id);
    // Everyone grieves: the close the most.
    for (const q of people(world).filter((q) => q.id !== p.id))
      expect(memoriesOf(world, q.id).some((m) => m['about'] === p.id)).toBe(true);
    for (let d = 0; d < 4 && p['status'] !== 'buried'; d += 1) step(world, sim, DAY);
    expect(lines(world, 'build.burialSited')).toHaveLength(1);
    const buried = lines(world, 'health.buried')[0]!;
    expect(buried, 'buried within 4 days').toBeDefined();
    expect(p['status']).toBe('buried');
    expect(traces(world, buried.id, died.id)).toBe(true);
    const grave = world.entities['grave']!.find((g) => g['person'] === p.id)!;
    expect([p['x'], p['y']]).toEqual([grave['x'], grave['y']]);
    expect(
      people(world).some((q) =>
        memoriesOf(world, q.id).some((m) => m['memory'] === h.mourn.burial),
      ),
    ).toBe(true);
  });

  it('names the wound they bled to death from even when its binding stopped it that hour', () => {
    const sim = createSim(mortal);
    const world = createWorld(sim, 'smoke');
    step(world, sim, DAY / 2);
    const p = people(world)[1]!;
    // Their home goes to the partner they shared it with; their laid bedroll is taken up.
    const partner = people(world)[2]!;
    p['partner'] = partner.id;
    const home = world.entities['house']!.find((x) => !x['of'])!;
    home['owner'] = p.id;
    layItem(
      world,
      { kind: game.life.cart.bedroll, count: 1, x: 1, y: 1, z: 0, made: 0 },
      {
        owner: p.id,
        state: 'laid',
      },
    );
    send(world, 'hurt', { person: p.id, part: 'left-arm', severity: 'deep' });
    step(world, sim, 1);
    const w = openWounds(world, p.id)[0]!;
    Object.assign(w, { bound: 2, bleed: 1 });
    bodyOf(world, p.id)!['blood'] = 1;
    step(world, sim, 60);
    expect(p['status']).toBe('dead');
    expect(lines(world, 'health.died')[0]!.data['cause']).toMatch(/left arm/);
    expect(home['owner']).toBe(partner.id);
    const rolls = world.entities['item']!.filter((i) => i['kind'] === game.life.cart.bedroll);
    expect(rolls.some((i) => i['owner'] === p.id && i['state'] === 'laid')).toBe(false);
  });

  it('adds a sickroom to the first cottage once two lie hurt at once', () => {
    const sim = createSim(withoutAccidents(game));
    const world = createWorld(sim, 'tallow');
    const cottage = () => (world.entities['house'] ?? []).find((x) => x['state'] === 'built');
    for (let d = 0; d < 20 && !cottage(); d += 1) step(world, sim, DAY);
    expect(cottage(), 'a cottage within 20 days').toBeDefined();
    const [a, b] = people(world);
    send(world, 'hurt', { person: a!.id, part: 'left-leg', severity: 'deep' });
    send(world, 'hurt', { person: b!.id, part: 'right-leg', severity: 'deep' });
    step(world, sim, 120);
    const sick = lines(world, 'build.sickroom')[0]!;
    expect(sick).toBeDefined();
    expect(sick.actors).toEqual(expect.arrayContaining([a!.id, b!.id]));
    expect((world.entities['house'] ?? []).some((x) => x['sick'] === 1)).toBe(true);
  });
});
