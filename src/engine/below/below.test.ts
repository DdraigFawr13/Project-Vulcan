// P8 Slice 7 part 1 done-when (V-434): a cave's size says what lives in it; a breach cites the
// cave's opening, gives a sign to whoever is below, comes up by the mine and feeds or is fought;
// one that cannot climb digs in twice the time; under Wall up the miners shut every gap, nobody
// inside, and take the walls down again; no child is struck.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  createSim,
  createWorld,
  grown,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { stepAlong } from '../band/index.ts';
import { entityOf, moveItem } from '../entity/index.ts';
import { greenOf, openNear } from '../build/index.ts';
import { wordsOf } from '../card/plates.ts';
import { nextDefence } from '../defence/index.ts';
import { layItem, storeOf } from '../goods/index.ts';
import { foesIn } from '../herding/index.ts';
import { mining, takeUpMining } from '../land/index.ts';
import { openAround, setTile, sinkShaftAt } from '../map/index.ts';
import { reachLevel } from '../map/levels.ts';
import { searchDig } from '../mine/index.ts';
import { reachFrom } from '../paths/index.ts';
import { peopleSystem } from '../people/index.ts';
import { contextFor } from '../sim/system.ts';
import { causeOf } from '../story/causes.ts';
import { begin, comeUp } from './breach.ts';
import { cutOff, shutNodes } from './dens.ts';
import { belowSystem } from './system.ts';
import { denCauses, breachNow, cavebeastsOf, densOf, caveWalls } from './tables.ts';
import { layWall, wallNeed } from './walls.ts';

type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;
const DAY = TICKS_PER_DAY;
const below = content.below;
const kind = (id: string) => content.terrain.kinds.findIndex((k) => k.id === id);
const told = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const ctxOf = (w: World, sim: Sim) => contextFor(w, sim, belowSystem);

/** A valley in its second year whose shaft on level 1 has a tunnel of three tiles into a cave of
 * `wide` by `high` in solid rock, with the tick at the hour. */
function mine(wide: number, high: number, stairs = false, stand = 1) {
  const courage = { ...content.fight.courage, stand: content.fight.courage.stand * stand };
  const sim = createSim({ ...content, fight: { ...content.fight, courage } });
  const w = createWorld(sim, 'anvil');
  w.tick = 400 * DAY;
  const ctx = ctxOf(w, sim);
  const W = w.map.width;
  const at = openNear(ctx, { x: greenOf(w).x + 12, y: greenOf(w).y }, 12, greenOf(w))!;
  reachLevel(ctx, 1, w.begunEvent);
  const layer = w.map.levels[0]!;
  // Solid rock about it, so the cave is as big as it is drawn.
  for (let y = at.y - 4; y <= at.y + high + 4; y += 1)
    for (let x = at.x - 4; x <= at.x + wide + 8; x += 1) {
      layer.tiles[y * W + x] = kind('limestone');
      layer.features[y * W + x] = 0;
    }
  sinkShaftAt(ctx, at.x, at.y, 0, 1, w.begunEvent);
  if (stairs) {
    setTile(ctx, at.x, at.y, kind('stairs-down'), w.begunEvent, 0);
    setTile(ctx, at.x, at.y, kind('stairs-up'), w.begunEvent, 1);
  }
  for (let y = 0; y < high; y += 1)
    for (let x = 0; x < wide; x += 1)
      layer.tiles[(at.y + y) * W + at.x + 4 + x] = kind('cave-floor');
  for (let x = 1; x <= 3; x += 1) {
    setTile(ctx, at.x + x, at.y, kind('stone-floor'), w.begunEvent, 1);
    openAround(ctx, at.x + x, at.y, 1, w.begunEvent);
  }
  return { sim, w, ctx, at, W };
}

/** Runs the below system for `minutes`; `each` a minute before it. */
function run(w: World, sim: Sim, minutes: number, each?: () => void): void {
  for (let i = 0; i < minutes; i += 1) {
    each?.();
    belowSystem.run!(ctxOf(w, sim));
    w.tick += 1;
  }
}

/** The storyteller's breach, due now, from the cave opened by `line`. */
const threat = (w: World, line: number) =>
  addEntity(w, 'threat', {
    ...{ kind: 'breach', neighbour: '', reason: 'cave', record: '', line },
    ...{ at: w.tick, state: 'due' },
  });

/** Runs until the beasts have come up, been and gone back, or it is over. */
function night(w: World, sim: Sim): EntityRow {
  const b = breachNow(w)!;
  b['due'] = w.tick;
  for (let i = 0; i < DAY && b['state'] === 'below'; i += 1) run(w, sim, 1);
  return b;
}

/** Food in the store, for them to come for. */
function stock(w: World): void {
  const [s] = storeOf(w);
  const at = { x: s!['x'] as number, y: s!['y'] as number, z: 0 };
  layItem(w, { kind: 'berries', count: 50, ...at, made: w.begunEvent });
}

const noFolk = (w: World) => {
  for (const p of alive(w)) Object.assign(p, { x: 1, y: 1, z: 0, path: [], doing: '' });
};

describe('what lives below', () => {
  it('goes by the size of the cave, in cave floor joined edge to edge', () => {
    for (const [wide, high, beast] of [
      [6, 6, undefined],
      [8, 5, 'giant-spider'],
      [15, 10, 'twrch'],
    ] as const) {
      const { w, sim } = mine(wide, high);
      run(w, sim, 1);
      const [d] = densOf(w);
      expect(d?.['beast']).toBe(beast);
      expect(told(w, 'below.bones')).toHaveLength(beast ? 0 : 1);
      if (d) expect(d['size']).toBe(wide * high);
    }
  });

  it('is an afanc once a flood reaches a cave something lives in, never an empty one', () => {
    for (const state of ['quiet', 'empty']) {
      const { w, sim, at } = mine(8, 5);
      run(w, sim, 1);
      const [d] = densOf(w);
      d!['state'] = state;
      addEntity(w, 'flood', {
        ...{ x: at.x + 5, y: at.y, z: 1, shaft: 0, how: '', until: w.tick + DAY },
        ...{ state: 'wet', line: w.begunEvent },
      });
      w.tick = 401 * DAY;
      run(w, sim, 1);
      expect(d!['beast']).toBe(state === 'quiet' ? 'afanc' : 'giant-spider');
      expect(d!['state']).toBe(state);
      if (state === 'quiet') expect(denCauses(d!)).toEqual([d!['line'], w.begunEvent]);
    }
  });

  it('breaches for the cave that was opened, and only with a way up and no wall ordered', () => {
    const { w, sim, ctx, at } = mine(8, 5);
    run(w, sim, 1);
    const [opened] = told(w, 'map.opened').filter((e) => String(e.data['what']) === 'a cave');
    expect(causeOf(w, content, 'cave').map((c) => c.settled)).toEqual([opened!.id]);
    w.systems['below']!['wall'] = 1;
    expect(causeOf(w, content, 'cave')).toEqual([]);
    w.systems['below']!['wall'] = 0;
    // The tunnel to it falls in: no way up.
    setTile(ctx, at.x + 2, at.y, kind('limestone'), w.begunEvent, 1);
    expect(causeOf(w, content, 'cave')).toEqual([]);
  });
});

describe('a breach', () => {
  it('gives a sign to whoever is on its level, then comes up by the mine, feeds and goes back', () => {
    const { w, sim, at } = mine(8, 5);
    run(w, sim, 1);
    noFolk(w);
    threat(w, densOf(w)[0]!['line'] as number);
    w.tick = 401 * DAY;
    run(w, sim, 60);
    const b = breachNow(w)!;
    // Nobody below, no sign.
    expect(b['sign']).toBe(0);
    const [p] = alive(w).filter((q) => grown(w, content, q));
    Object.assign(p!, { x: at.x, y: at.y, z: 1 });
    run(w, sim, 60);
    const [sign] = told(w, 'below.sign');
    expect(sign!.causes).toContain(densOf(w)[0]!['line']);
    expect(sign!.actors).toEqual([p!.id]);
    expect(nextDefence(w, content).kind).toBe('none');
    noFolk(w);
    stock(w);
    night(w, sim);
    const [up] = told(w, 'below.up');
    expect(up!.causes).toContain(sign!.id);
    expect(up!.data['first']).toBe('');
    expect([b['mx'], b['my']]).toEqual([at.x, at.y]);
    let seen = 0;
    run(w, sim, 900, () => (seen = Math.max(seen, foesIn(w).length)));
    expect(seen).toBe(densOf(w)[0]!['left']);
    expect(told(w, 'below.fed')).toHaveLength(1);
    expect(String(told(w, 'below.fed')[0]!.data['goods'])).toMatch(/berries/);
    expect(b['state']).toBe('below');
    expect(cavebeastsOf(w, b)).toEqual([]);
    // Left alone long enough, they go to the deep.
    w.tick = (b['at'] as number) + below.deep * DAY;
    comeUp(ctxOf(w, sim), b);
    expect([b['ended'], densOf(w)[0]!['state']]).toEqual(['gone', 'empty']);
  });

  it('by one that cannot climb a ladder takes twice as long and digs its own way; not by stairs', () => {
    for (const stairs of [false, true]) {
      const { w, sim, at } = mine(15, 10, stairs);
      run(w, sim, 1);
      noFolk(w);
      threat(w, densOf(w)[0]!['line'] as number);
      w.tick = 401 * DAY;
      run(w, sim, 1);
      const b = breachNow(w)!;
      // To the night's hour.
      w.tick = (b['due'] as number) + below.night.hour * 60;
      run(w, sim, 1);
      expect(b['state']).toBe(stairs ? 'out' : 'below');
      if (stairs) continue;
      w.tick = (b['due'] as number) + below.night.hour * 60 - ((b['due'] as number) % DAY);
      run(w, sim, 5);
      expect(b['state']).not.toBe('below');
      expect(b['due']).toBe((b['at'] as number) + below.hungry * below.ladder * DAY + 60);
      expect([b['hx'], b['hy']]).not.toEqual([at.x, at.y]);
      expect(String(told(w, 'below.up')[0]!.data['dug'])).toMatch(/dug/);
    }
  });

  it.each([
    ['a spider', 8, 5],
    ['a great boar, worn down over its comings', 15, 10],
  ])('by %s is fought by those near; no child is struck, and the dead stay dead', (_, x, y) => {
    const { w, sim } = mine(x, y, true, -100);
    run(w, sim, 1);
    const [d] = densOf(w);
    d!['left'] = 1;
    threat(w, d!['line'] as number);
    w.tick = 401 * DAY;
    run(w, sim, 1);
    stock(w);
    const [child, ...folk] = alive(w);
    child!['born'] = 9999; // a child now, whoever they were
    for (const p of folk) {
      const spear = layItem(w, { kind: 'spear', count: 1, ...greenOf(w), made: w.begunEvent });
      moveItem(entityOf(w, 'item', spear)!, { holder: p.id });
    }
    // Night after night, until a blow is deep enough.
    let b = breachNow(w)!;
    let carried = 0;
    for (let n = 0; n < 40 && breachNow(w); n += 1) {
      b['at'] = w.tick;
      b = night(w, sim);
      w.entities['wound'] = (w.entities['wound'] ?? []).filter((x) => x['person'] === child!.id);
      w.entities['body'] = []; // everyone is whole again
      for (const p of alive(w))
        Object.assign(p, { x: b['x'], y: b['y'], z: 0, doing: '', path: [] });
      run(w, sim, 900);
      if (d!['state'] === 'quiet') carried = Math.max(carried, d!['hurt'] as number);
    }
    expect(told(w, 'below.fought').length).toBeGreaterThan(0);
    expect((w.entities['wound'] ?? []).filter((x) => x['person'] === child!.id)).toEqual([]);
    expect(carried > 0).toBe(d!['beast'] === 'twrch'); // a great one bears its wounds back
    expect(b['ended']).toBe('killed');
    expect(d!['state']).toBe('empty');
    expect(told(w, 'below.killed')).toHaveLength(1);
    expect(breachNow(w)).toBeUndefined();
  });

  it('raises a card with two acts and what each costs', () => {
    const { w, sim } = mine(8, 5);
    run(w, sim, 1);
    threat(w, densOf(w)[0]!['line'] as number);
    run(w, sim, 60);
    for (const p of alive(w)) p['z'] = 1;
    run(w, sim, 60);
    const [sign] = told(w, 'below.sign');
    const def = content.cards.kinds.find((k) => k.id === 'breach')!;
    const words = wordsOf(w, content, def, sign!);
    expect(words.plates.map((p) => p.id)).toEqual(['wall', 'arms', 'none']);
    expect(words.plates[0]!.command).toEqual({ kind: 'setCaves', data: { order: 'wall' } });
    expect(words.plates[0]!.cost).toMatch(/^Stone for one gap: 2,/);
    for (const t of [words.title, words.body, ...words.plates.map((p) => p.cost)])
      expect(t).not.toMatch(/[{}]|undefined| {2}/);
  });
});

describe('the mine about a breach', () => {
  it('has the miners search another way, and come back to the held one after', () => {
    const { w, sim, ctx, at, W } = mine(8, 5);
    run(w, sim, 1);
    addEntity(w, 'shaft', {
      ...{ x: at.x, y: at.y, metal: 'copper', to: 1, state: 'done', depth: 1, sentBack: 0 },
      ...{ line: w.begunEvent, why: '' },
    });
    // Copper looked for on this level, for the test's shaft.
    const features = content.features.map((f) =>
      f.id === 'copper' ? { ...f, vein: { ...f.vein!, level: 1 } } : f,
    );
    const looking = { ...ctx, content: { ...ctx.content, features } };
    const look = () => searchDig(looking, 'copper', [], new Set(shutNodes(w, content)));
    // The cave's edge is the farthest start, so it comes first.
    const inCave = (i: number) => (densOf(w)[0]!['tiles'] as number[]).includes(i);
    expect(inCave(look()!.from)).toBe(true);
    threat(w, densOf(w)[0]!['line'] as number);
    run(w, sim, 60);
    expect(breachNow(w)).toBeDefined();
    const other = look()!;
    expect(inCave(other.from)).toBe(false);
    expect(Math.abs((other.from % W) - at.x)).toBeLessThan(4);
    breachNow(w)!['state'] = 'over';
    expect(inCave(look()!.from)).toBe(true);
  });
});

describe('the Caves order', () => {
  it('shuts a cave behind another with that one, and names only what is known', () => {
    const { w, sim, ctx, at } = mine(8, 5);
    const layer = w.map.levels[0]!;
    for (let y = 0; y < 5; y += 1)
      for (let x = 13; x < 21; x += 1) {
        const i = (at.y + y) * w.map.width + at.x + x;
        layer.tiles[i] = kind('cave-floor');
        layer.features[i] = 0;
      }
    setTile(ctx, at.x + 12, at.y, kind('stone-floor'), w.begunEvent, 1);
    openAround(ctx, at.x + 12, at.y, 1, w.begunEvent);
    run(w, sim, 1);
    const [near, far] = densOf(w) as [EntityRow, EntityRow];
    expect(far['x']).toBeGreaterThan(near['x'] as number);
    noFolk(w);
    expect(wallNeed(w, content)).toMatchObject({ gaps: 1, caves: 1 });
    // The far one stirs, and the near one is walled up.
    begin(ctx, far, 0);
    const order = { kind: 'setCaves', data: { order: 'wall' } } as never;
    belowSystem.commands!['setCaves']!(ctx, order, w.begunEvent);
    expect(caveWalls(w)).toHaveLength(1);
    layWall(ctx, alive(w)[0]!, caveWalls(w)[0]!);
    expect([near['state'], far['state']]).toEqual(['walled', 'quiet']);
    expect(cutOff(w, content, far)).toBe(true);
    expect(wallNeed(w, content)).toMatchObject({ gaps: 0, caves: 0 });
    expect(breachNow(w)).toBeUndefined();
    expect(told(w, 'below.walled')[0]!.data['the']).toBe('something');
  });

  it('has the miners shut every gap with nobody inside, and open them again', () => {
    const { w, sim, ctx, at, W } = mine(8, 5);
    run(w, sim, 1);
    const [p, q] = alive(w).filter((x) => grown(w, content, x)) as [EntityRow, EntityRow];
    const cave = { x: at.x + 5, y: at.y + 1, z: 1 };
    noFolk(w);
    Object.assign(p, { ...greenOf(w), z: 0 });
    Object.assign(q, cave);
    layItem(w, { kind: 'stone', count: 2, ...greenOf(w), made: w.begunEvent });
    const order = (to: string) =>
      belowSystem.commands!['setCaves']!(
        ctx,
        { kind: 'setCaves', data: { order: to } } as never,
        w.begunEvent,
      );
    const people = contextFor(w, sim, peopleSystem);
    /** Until `p` has no more to do at the walls. */
    const work = () => {
      for (let i = 0; i < 2000; i += 1) {
        if (p['job'] !== 'mine' && !takeUpMining(people, p)) return;
        if ((p['path'] as number[]).length) stepAlong(people, p, false);
        else mining(people, p);
        w.tick += 1;
      }
    };
    order('wall');
    expect(caveWalls(w)).toHaveLength(1);
    // Someone is in there: the wall waits.
    work();
    expect(told(w, 'below.wallLaid')).toHaveLength(0);
    Object.assign(q, { x: 1, y: 1, z: 0 });
    work();
    expect(densOf(w)[0]!['state']).toBe('walled');
    const inside = reachFrom(content, w.map, { ...at, z: 1 });
    expect(inside(cave)).toBe(false);
    expect(w.map.levels[0]!.tiles[at.y * W + at.x + 4]).toBe(kind(below.wall.kind));
    order('open');
    work();
    expect(densOf(w)[0]!['state']).toBe('quiet');
    expect(caveWalls(w)).toEqual([]);
    expect(reachFrom(content, w.map, { ...at, z: 1 })(cave)).toBe(true);
    // The stone is had back.
    const stone = w.entities['item']!.filter((i) => i['kind'] === 'stone' && i['z'] === 1);
    expect(stone.reduce((n, i) => n + (i['count'] as number), 0)).toBe(below.wall.count);
  });
});
