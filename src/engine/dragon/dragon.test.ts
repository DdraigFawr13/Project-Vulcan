// P8 Slice 9 done-when (V-439): only a valley in a recorded dragon's range has one; its first visit
// is booked for the second autumn (or the year it wakes) and lands by day; its price is the day's
// store by its temper; paid it stays away for years, unpaid it helps itself; a price on its head
// brings a hunter, paid only if it is hurt or killed; it strikes nobody who did not stand.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  boutsOf,
  clockAt,
  createSim,
  createWorld,
  grown,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
} from '../index.ts';
import { removeEntity } from '../entity/index.ts';
import { house } from '../build/testhouse.ts';
import { greenOf } from '../build/index.ts';
import { about } from '../asks/masters.ts';
import { wordsOf } from '../card/plates.ts';
import { layItem, storeCounts, storeOf } from '../goods/index.ts';
import { renderEvent } from '../log/index.ts';
import { dragonNear } from '../region/index.ts';
import { contextFor } from '../sim/system.ts';
import { dragonSystem } from './system.ts';
import { bountyNow, dragonOf } from './tables.ts';

const DAY = TICKS_PER_DAY;
const [GREEDY, WRATHFUL, SLUMBERING] = ['amber-hope/1', 'clay-nant/1', 'cinder-ridge/2'];
const FOOD = Object.keys(game.life.eat)[0]!;
type World = ReturnType<typeof createWorld>;

/** The game with a fight that can go one way only. */
const fight = (f: Partial<EngineContent['dragon']['fight']>): EngineContent => ({
  ...game,
  dragon: { ...game.dragon, fight: { ...game.dragon.fight, ...f } },
});

/** Every blow that lands is its death. */
const mortal: EngineContent = {
  ...fight({ hide: 0, strike: 0, kills: 100 }),
  health: {
    ...game.health,
    severities: game.health.severities.map((s) => (s.mortal ? { ...s, mortal: 100 } : s)),
  },
  fight: {
    ...game.fight,
    weapons: game.fight.weapons.map((x) => ({ ...x, severities: [0, 0, 100] })),
  },
};

/** Valley `seed` at midnight of the day its dragon is booked for, with goods in store. */
function valley(seed: string, content: EngineContent = game, goods: Record<string, number> = {}) {
  const sim = createSim(content);
  const w = createWorld(sim, seed);
  const d = dragonOf(w)!;
  const [s] = storeOf(w);
  const at = { x: s!['x'] as number, y: s!['y'] as number, z: 0 };
  // The camp's own first food is eaten long since.
  for (const i of [...w.entities['item']!])
    if (game.life.eat[i['kind'] as string]) removeEntity(w, 'item', i.id);
  for (const [kind, count] of Object.entries({ [FOOD]: 900, carving: 300, ...goods }))
    if (count) layItem(w, { kind, count, ...at, made: w.begunEvent });
  w.tick = d['next'] as number;
  const ctx = () => contextFor(w, sim, dragonSystem);
  const run = (until: () => boolean, most = 3 * DAY) => {
    for (let i = 0; i < most && !until(); i += 1) {
      dragonSystem.run!(ctx());
      w.tick += 1;
    }
  };
  const send = (kind: string) =>
    dragonSystem.commands![kind]!(ctx(), { kind, data: {} } as never, w.begunEvent);
  const down = () => run(() => d['state'] === 'in');
  const home = () => run(() => d['state'] === 'away' || d['state'] === 'dead');
  return { w, d, sim, content, run, send, down, home, ctx };
}
type Valley = ReturnType<typeof valley>;

const told = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const held = (w: World, kind: string) => storeCounts(w, [kind]).get(kind) ?? 0;
const card = ({ w, d, content }: Valley) => {
  const line = allLines(w).find((e) => e.id === d['ask'])!;
  return wordsOf(
    w,
    content,
    content.cards.kinds.find((k) => k.id === 'dragon')!,
    line,
  );
};
const daysTo = (w: World, d: EntityRow) => ((d['next'] as number) - w.tick) / DAY;
/** `n` beasts kept, in a pasture of their own. */
function keep(w: World, n: number): () => number {
  const pasture = 9999;
  addEntity(w, 'flock', { pasture, line: w.begunEvent } as never);
  const herd = addEntity(w, 'herd', { species: 'sheep', kept: pasture } as never);
  for (let i = 0; i < n; i += 1) addEntity(w, 'animal', { herd } as never);
  return () => w.entities['animal']!.filter((a) => a['herd'] === herd).length;
}

/** Its price is set, the hunter comes and it is down again to meet them. */
function hunted(content: EngineContent, during = (_w: World, _hunter: EntityRow) => {}) {
  const v = valley(GREEDY!, content);
  const { w, d } = v;
  v.down();
  v.send('setPrice');
  const left = held(w, 'carving');
  v.home();
  const b = bountyNow(w)!;
  w.tick = b['due'] as number;
  v.run(() => b['state'] === 'coming');
  const hunter = w.entities['person']!.find((p) => p.id === b['hunter'])!;
  const g = greenOf(w);
  Object.assign(hunter, { path: [], x: g.x, y: g.y });
  v.run(() => b['state'] === 'here');
  // Everyone is by the green, and nobody but the hunter keeps arms.
  for (const p of alive(w)) Object.assign(p, { x: g.x, y: g.y, z: 0 });
  // Past the quiet spell its last visit began.
  w.tick = Math.max(w.tick, d['next'] as number);
  v.down();
  const line = told(w, 'dragon.came').at(-1)!;
  v.run(() => boutsOf(w).length > 0);
  during(w, hunter);
  v.run(() => told(w, 'dragon.fought').length > 0);
  return { ...v, b, hunter, left, line };
}

describe('which valleys have a dragon near', () => {
  it('names one whose range reaches the valley, from the record, and none elsewhere', () => {
    const near = (seed: string) => dragonNear(seed, game);
    expect(near(GREEDY!)).toMatchObject({ temper: 'greedy', days: 4, dir: 'north-west' });
    expect(near(WRATHFUL!)).toMatchObject({ temper: 'wrathful', days: 6, onMap: false });
    expect(near(SLUMBERING!)).toMatchObject({ temper: 'slumbering', wakes: 256 });
    for (const seed of ['anvil/1', 'smoke/2', 'tallow/1', 'ledger'])
      expect(near(seed)).toBe(undefined);
    const w = createWorld(createSim(game), 'anvil/1');
    expect(dragonOf(w)).toBe(undefined);
    expect(allLines(w).some((e) => e.type.startsWith('dragon.'))).toBe(false);
  });

  it('cites the record it was named from', () => {
    const { w, d } = valley(GREEDY!);
    const near = told(w, 'dragon.near')[0]!;
    expect(near.id).toBe(d['near']);
    expect(near.causes).toEqual(told(w, 'dragon.record').map((e) => e.id));
    expect(String(told(w, 'dragon.record')[0]!.data['text'])).toContain('Pendyn');
  });
});

describe('when it comes', () => {
  it('is booked for the second autumn, waits for morning and comes down by the green', () => {
    const { w, d, down } = valley(GREEDY!);
    // Seasons count from spring: 2 is autumn.
    const { year, season } = clockAt(w.tick, game.calendar);
    expect([year, season]).toEqual([2, 2]);
    expect(clockAt(w.tick, game.calendar).hour).toBe(0);
    down();
    const { hour } = clockAt(w.tick, game.calendar);
    expect(hour).toBeGreaterThanOrEqual(game.dragon.hours.from);
    expect(Math.floor(w.tick / DAY)).toBe(531);
    const g = greenOf(w);
    const far = Math.max(Math.abs((d['x'] as number) - g.x), Math.abs((d['y'] as number) - g.y));
    expect(far).toBeLessThanOrEqual(game.dragon.land.far * 2);
    expect(w.entities['threat']!.filter((t) => t['kind'] === 'dragon')).toHaveLength(1);
  });

  it('waits out a quiet spell and the breather after a death', () => {
    for (const key of ['threat', 'death']) {
      const { w, d, run } = valley(GREEDY!);
      w.systems['story']![key] = w.tick;
      run(() => d['state'] !== 'away', 2 * DAY);
      expect(d['state']).toBe('away');
    }
  });

  it('passes far off once in the first autumn, and never before it wakes', () => {
    const a = valley(GREEDY!);
    a.w.tick = (531 - 336) * DAY;
    a.run(() => false, DAY);
    expect(told(a.w, 'dragon.passed')).toHaveLength(1);
    expect(a.d['visits']).toBe(0);
    const s = valley(SLUMBERING!);
    for (const day of [195, 531, 867, 1203, 1539]) {
      s.w.tick = day * DAY;
      s.run(() => false, DAY);
    }
    expect([s.d['state'], s.d['visits'], told(s.w, 'dragon.passed').length]).toEqual([
      'asleep',
      0,
      0,
    ]);
    s.w.tick = s.d['next'] as number;
    s.down();
    expect(clockAt(s.w.tick, game.calendar).year).toBe(6);
    expect(told(s.w, 'dragon.woke')).toHaveLength(1);
  });

  it('dies of age in the year the record sets, and is gone for good', () => {
    const { w, d, run } = valley(GREEDY!);
    w.tick = d['dies'] as number;
    run(() => d['state'] === 'dead', 60);
    expect(clockAt(w.tick, game.calendar).year).toBe(8);
    expect(told(w, 'dragon.died')).toHaveLength(1);
  });
});

describe('its price', () => {
  it("is a third of the day's store for a greedy one, and buys about two years", () => {
    const v = valley(GREEDY!);
    const { w, d } = v;
    v.down();
    expect([d['food'], JSON.parse(d['fine'] as string)]).toEqual([297, [['carving', 99]]]);
    expect(card(v).plates.map((p) => p.id)).toEqual(['lay', 'bounty', 'none']);
    expect(card(v).body).toContain('Pendyn paid it in Years 48 and 49');
    expect(card(v).plates[0]!.cost).toContain('297 of our 900 food and 99 of our 300 carving');
    v.send('layPrice');
    v.home();
    expect([held(w, FOOD), held(w, 'carving')]).toEqual([603, 201]);
    expect(Math.abs(daysTo(w, d) - 672)).toBeLessThan(68);
    const [paid] = told(w, 'dragon.paid');
    const no = told(w, 'dragon.unwilling')[0]!;
    // Nobody is on both sides, and those who would not are the greedy and the hot-tempered.
    expect(paid!.actors.filter((id) => no.actors.includes(id))).toEqual([]);
    expect(renderEvent(paid!, v.sim.templates, String)).toContain('297 food and 99 carving');
  });

  it('counts the heaps by the fields with the store, as the valley does', () => {
    const v = valley(GREEDY!, game, { [FOOD]: 0 });
    const { x, y } = greenOf(v.w);
    layItem(v.w, { kind: FOOD, count: 900, x: x + 3, y: y + 3, z: 0, made: v.w.begunEvent });
    v.down();
    expect([held(v.w, FOOD), v.d['ofFood']]).toEqual([0, 900]);
    v.home();
    expect(storeCounts(v.w, [FOOD], true).get(FOOD)).toBe(603);
  });

  it('unpaid, takes food but never a fine thing, and is back in half a year', () => {
    const v = valley(GREEDY!);
    v.down();
    v.home();
    expect([held(v.w, FOOD), held(v.w, 'carving')]).toEqual([603, 300]);
    expect(Math.abs(daysTo(v.w, v.d) - 168)).toBeLessThan(18);
  });

  it('is beasts for a wrathful one, food where none are kept, and scorned it burns a roof', () => {
    const never = {
      ...game.dragons,
      tempers: game.dragons.tempers.map((t) => ({ ...t, courtAccept: 0 })),
    };
    const v = valley(WRATHFUL!, { ...game, dragons: never });
    v.down();
    expect([v.d['beasts'], v.d['food']]).toEqual([0, 297]);
    const h = valley(WRATHFUL!, { ...game, dragons: never });
    const beasts = keep(h.w, 9);
    const roof = house(h.w, game, 12, 0);
    const manned = house(h.w, game, 20, 0);
    // Down beside the lived-in one, so that is the nearest thatch.
    const near = () => Object.assign(h.d, { gx: manned['x'], gy: manned['y'] });
    for (const p of alive(h.w))
      Object.assign(p, { x: (manned['x'] as number) + 2, y: (manned['y'] as number) + 2 });
    h.w.map.snowLie.fill(0);
    h.run(() => h.d['state'] === 'sky');
    near();
    h.down();
    expect([h.d['beasts'], h.d['food']]).toEqual([2, 0]);
    expect(card(h).plates[0]!.name).toBe('Leave it the beasts');
    h.send('layPrice');
    h.home();
    expect(told(h.w, 'dragon.spurned')).toHaveLength(1);
    expect(beasts()).toBe(7);
    const [fire] = told(h.w, 'blaze.began');
    expect(fire!.causes).toEqual([told(h.w, 'dragon.took')[0]!.id]);
    // The one with nobody in it, though the other stands there too.
    expect(h.w.entities['burning']!.map((b) => b['ref'])).toEqual([roof.id]);
  });

  it('offers no act that cannot be done', () => {
    const v = valley(GREEDY!, game, { [FOOD]: 0, carving: 0 });
    v.down();
    expect(card(v).plates.map((p) => p.id)).toEqual(['none']);
    v.send('layPrice');
    v.send('setPrice');
    expect([v.d['order'], bountyNow(v.w)]).toEqual([0, undefined]);
    v.home();
    expect(told(v.w, 'dragon.took')[0]!.data['took']).toBe(game.dragon.words['tookNone']);
  });
});

describe('a price on its head', () => {
  const struck = (w: World) => told(w, 'health.hurt').flatMap((e) => e.actors.slice(0, 1));

  it('brings a hunter who meets it; hurt, it stays away three years and they are paid', () => {
    const v = hunted(fight({ hide: 0, kills: 0, strike: 0, tough: 2 }));
    expect(v.left).toBe(260);
    expect(v.line.data['ask']).toBe('');
    expect(told(v.w, 'dragon.hurt')).toHaveLength(1);
    expect(Math.abs(daysTo(v.w, v.d) - 1008)).toBeLessThan(102);
    v.run(() => v.b['state'] === 'over', DAY);
    expect(String(told(v.w, 'dragon.hunterHome')[0]!.data['with'])).toContain('40');
    expect(held(v.w, 'carving')).toBe(260);
  });

  it('is over all the same when the hunter dies in the middle of it, and frees who stood', () => {
    const v = hunted(fight({ hide: 0, kills: 0, strike: 0, tough: 9 }), (w, hunter) => {
      hunter['status'] = 'dead';
      bountyNow(w)!['state'] = 'lost';
    });
    expect([boutsOf(v.w).length, told(v.w, 'dragon.fought').length]).toEqual([0, 1]);
    v.home();
    expect(v.d['state']).toBe('away');
  });

  it('meets it alone unless others keep arms, and a wound that is not its death never kills it', () => {
    const v = hunted(fight({ hide: 0, kills: 0, strike: 0, tough: 1 }));
    expect(told(v.w, 'dragon.fought')[0]!.actors).toEqual([v.hunter.id]);
    expect([told(v.w, 'dragon.killed').length, told(v.w, 'dragon.hurt').length]).toEqual([0, 1]);
  });

  it('keeps no travelling master away while the hunter lives here', () => {
    const { hunter, w } = hunted(fight({ hide: 100, strike: 0 }));
    expect([hunter['status'], hunter['master']]).toEqual(['alive', game.dragon.bounty.noun]);
    expect(w.entities['person']!.some((p) => about(game, p))).toBe(false);
  });

  it('refuses an answer once it is gone', () => {
    const v = valley(GREEDY!);
    v.down();
    v.home();
    v.send('layPrice');
    v.send('setPrice');
    expect(told(v.w, 'command.refused')).toHaveLength(2);
    expect(held(v.w, 'carving')).toBe(300);
  });

  it('killed, it is gone for good and some of its hoard is ours', () => {
    const v = hunted(mortal);
    expect([v.d['state'], told(v.w, 'dragon.killed').length]).toEqual(['dead', 1]);
    expect(v.w.entities['item']!.some((i) => i['kind'] === 'crown')).toBe(true);
    v.w.tick += 3 * 336 * DAY;
    v.run(() => false, DAY);
    expect(told(v.w, 'dragon.came')).toHaveLength(2);
  });

  it('when it wins, the price goes back, the card comes, and only the hunter was struck', () => {
    const v = hunted(fight({ hide: 100, strike: 100 }));
    expect(told(v.w, 'dragon.priceBack')).toHaveLength(1);
    expect(
      v.w.entities['item']!.filter((i) => i['kind'] === 'carving').reduce(
        (n, i) => n + (i['count'] as number),
        0,
      ),
    ).toBe(300);
    const stays = told(v.w, 'dragon.stays')[0]!;
    expect([v.d['ask'], stays.data['ask']]).toEqual([stays.id, '1']);
    expect(card(v).plates.map((p) => p.id)).toContain('lay');
    expect(new Set(struck(v.w))).toEqual(new Set([v.hunter.id]));
    expect(
      alive(v.w)
        .filter((p) => !grown(v.w, game, p))
        .every((p) => !struck(v.w).includes(p.id)),
    ).toBe(true);
  });
});
