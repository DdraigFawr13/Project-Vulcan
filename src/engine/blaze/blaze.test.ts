// P8 Slice 6 (V-383, docs/FIRE_AND_FAMINE.md): fire spreads by material and weather, needs a real spark,
// is fought with water by those who hear, and never catches a child.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  alive,
  allLines,
  createSim,
  createWorld,
  grown,
  isBurnt,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { bedSpot, greenOf } from '../build/index.ts';
import { cardOf, cardSystem, openCards } from '../card/index.ts';
import { defenceSystem } from '../defence/index.ts';
import { ensureBody } from '../health/wounds.ts';
import { peopleSystem } from '../people/index.ts';
import { contextFor } from '../sim/system.ts';
import { begin, thatchNow } from './begin.ts';
import { sparksNow, takeFireDay } from './spark.ts';
import { blazeSystem } from './system.ts';
import { blazeNow, bucketOf, burningNow } from './tables.ts';
import { answerFire, fireRung } from './water.ts';

type World = ReturnType<typeof createWorld>;
const sim = createSim(content);
const DAY = TICKS_PER_DAY;

/** A house of `wall` under `roof`, its corner (dx, dy) from the green, with walls, door and floor. */
function house(w: World, dx: number, dy: number, wall = 'wall-stone', owner = 0): EntityRow {
  const g = greenOf(w);
  const [x, y, width] = [g.x + dx, g.y + dy, w.map.width];
  const id = addEntity(w, 'house', {
    ...{ size: 'cottage', x, y, w: 5, h: 5, roof: 'thatch', state: 'built', wall, owner },
    ...{ of: 0, sick: 0, inn: '', hall: 0, line: 0, built: w.begunEvent },
  });
  const index = (part: string) => content.buildings.parts.findIndex((p) => p.id === part) + 1;
  for (let j = 0; j < 5; j += 1)
    for (let i = 0; i < 5; i += 1) {
      const edge = i === 0 || j === 0 || i === 4 || j === 4;
      const part = !edge ? 'floor-wood' : i === 2 && j === 4 ? 'door-wood' : wall;
      w.map.built[(y + j) * width + x + i] = index(part);
      addEntity(w, 'plan', {
        ...{ house: id, part, x: x + i, y: y + j, z: 0, state: 'built', have: 0, also: 0 },
        ...{ work: 0, done: 1, waited: 0, line: 0 },
      });
    }
  return w.entities['house']!.find((h) => h.id === id)!;
}

/** A dry valley past its first year, everyone awake on the green. */
function valley(): { w: World; ctx: ReturnType<typeof contextFor> } {
  const w = createWorld(sim, 'anvil/1');
  w.tick = 400 * DAY + 12 * 60 + 1;
  w.map.tiles.fill(
    content.terrain.kinds.findIndex((k) => k.buildable && !k.water),
    0,
    0,
  );
  Object.assign(w.systems['weather']!, { dryRun: 5, wet: 0, gale: 0 });
  w.map.snowLie.fill(0);
  return { w, ctx: contextFor(w, sim, blazeSystem) };
}

/** Runs the fire, and the people too if `folk`, for `minutes` or until it is out. */
function burnFor(w: World, minutes: number, folk = false): void {
  for (let i = 0; i < minutes && blazeNow(w); i += 1) {
    if (folk) peopleSystem.run!(contextFor(w, sim, peopleSystem));
    blazeSystem.run!(contextFor(w, sim, blazeSystem));
    w.tick += 1;
  }
}

const told = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const light = (ctx: ReturnType<typeof contextFor>, h: EntityRow, by = 0) =>
  begin(ctx, {
    ...{ kind: 'hearth', by, causes: [] },
    thing: thatchNow(ctx).find((t) => t.ref === h.id)!,
  });
/** Nobody within sight: the fire is left to burn. */
const sendAway = (w: World) => {
  for (const p of alive(w)) p['status'] = 'away';
};

describe('fires that spread', () => {
  it('leaps to thatch within two tiles, not past it, and leaves stone walls standing', () => {
    const { w, ctx } = valley();
    const [a, b, c] = [house(w, 0, 0), house(w, 7, 0), house(w, 15, 0)];
    sendAway(w);
    light(ctx, a);
    burnFor(w, 400);
    expect([a, b, c].map((h) => h['roof'])).toEqual(['', '', 'thatch']);
    expect(told(w, 'blaze.spread')).toHaveLength(1);
    const walls = w.entities['plan']!.filter((p) => p['part'] === 'wall-stone');
    expect(walls.every((p) => p['state'] === 'built')).toBe(true);
    const [out] = told(w, 'blaze.out');
    expect(out!.data['burned']).toBe('2 roofs burned');
    expect(isBurnt(w, a.id) && isBurnt(w, b.id) && !isBurnt(w, c.id)).toBe(true);
    // Nobody is given a bed in a burnt house.
    const bed = bedSpot(w, content)!;
    expect(bed && bed.x >= (c['x'] as number)).toBe(true);
  });

  it('takes timber walls down to a shell, and thatch under snow never catches', () => {
    const { w, ctx } = valley();
    const [a, b] = [house(w, 0, 0, 'wall-wood'), house(w, 7, 0)];
    sendAway(w);
    light(ctx, a);
    w.map.snowLie.fill(9);
    // Its own thatch burns; snow keeps the next one, but its walls still catch.
    burnFor(w, 600);
    expect(b['roof']).toBe('thatch');
    const walls = w.entities['plan']!.filter((p) => p['part'] === 'wall-wood');
    expect(walls.every((p) => p['state'] === 'plan')).toBe(true);
    expect(told(w, 'blaze.out')[0]!.data['burned']).toContain('burned to the ground');
  });

  it('needs a real spark: a lit hearth with nobody in, in a dry spell', () => {
    const { w, ctx } = valley();
    const owner = alive(w)[0]!;
    const h = house(w, 0, 6, 'wall-stone', owner.id);
    const at = { x: (h['x'] as number) + 2, y: (h['y'] as number) + 2, z: 0 };
    const piece = addEntity(w, 'furniture', { kind: 'hearth', ...at, owner: 0, line: 0 });
    const fire = addEntity(w, 'fire', { piece, lit: 0, line: 0 });
    addEntity(w, 'threat', { kind: 'fire', neighbour: '', line: 0, at: w.tick, state: 'due' });
    const row = w.entities['fire']!.find((f) => f.id === fire)!;
    takeFireDay(ctx);
    expect(blazeNow(w)).toBeUndefined();
    row['lit'] = 1;
    // Someone in the house minds it.
    const was = { x: owner['x'], y: owner['y'] };
    Object.assign(owner, at);
    expect(sparksNow(ctx, [])).toHaveLength(0);
    Object.assign(owner, was);
    w.systems['weather']!['dryRun'] = 0;
    takeFireDay(ctx);
    expect(blazeNow(w)).toBeUndefined();
    w.systems['weather']!['dryRun'] = 5;
    takeFireDay(ctx);
    const [began] = told(w, 'blaze.began');
    expect(String(began!.data['whose'])).toContain(owner['name'] as string);
    expect(blazeNow(w)!['by']).toBe(owner.id);
  });

  it('is fought from the water by grown-ups who heard, never a child, and saves the roof or not', () => {
    const { w, ctx } = valley();
    const a = house(w, 3, 3);
    const child = alive(w).at(-1)!;
    child['born'] = (child['born'] as number) + 500;
    expect(grown(w, content, child)).toBe(false);
    const g = greenOf(w);
    addEntity(w, 'well', { x: g.x, y: g.y + 12, z: 0, state: 'built', line: 0 });
    light(ctx, a);
    burnFor(w, 300, true);
    const [cry] = told(w, 'blaze.cry');
    expect(cry!.actors[0]).not.toBe(child.id);
    const [out] = told(w, 'blaze.out');
    expect(out!.actors.length).toBeGreaterThan(0);
    expect(out!.actors).not.toContain(child.id);
    expect(String(out!.data['fought'])).toMatch(/with [1-9]\d* buckets/);
    // Water in time saves the thatch, which would burn for longer than this with nobody there.
    expect(a['roof']).toBe('thatch');
    expect(w.entities['bucket'] ?? []).toEqual([]);
  });

  it('gets a sick child out at once and burns only a grown-up nobody fetches', () => {
    const { w, ctx } = valley();
    const a = house(w, 3, 3);
    const [ill, child, ...rest] = alive(w);
    child!['born'] = (child!['born'] as number) + 500;
    for (const p of rest) p['status'] = 'away';
    for (const [p, dx] of [
      [ill!, 1],
      [child!, 3],
    ] as const) {
      Object.assign(p, { x: (a['x'] as number) + dx, y: (a['y'] as number) + 1, z: 0 });
      ensureBody(w, content, p)['down'] = 1;
    }
    light(ctx, a);
    burnFor(w, 1);
    // Before anyone has seen it.
    expect(told(w, 'blaze.cry')).toHaveLength(0);
    expect(told(w, 'blaze.rescued').map((e) => e.actors)).toEqual([[child!.id]]);
    burnFor(w, 200);
    const hurt = told(w, 'health.hurt');
    expect(hurt.map((e) => e.actors[0])).toEqual([ill!.id]);
    expect(told(w, 'blaze.rescued').map((e) => e.actors.at(-1))).toEqual([child!.id]);
  });

  it('offers the bell, which brings every able grown-up and shelters nobody', () => {
    const { w, ctx } = valley();
    light(ctx, house(w, 3, 3));
    // Asleep beyond the smoke and out of sight: only the bell can bring them.
    const from = greenOf(w);
    for (const p of alive(w)) Object.assign(p, { x: from.x - 14, y: from.y - 4, z: 0 });
    cardSystem.run!(contextFor(w, sim, cardSystem));
    const card = openCards(w).find((c) => c['kind'] === 'fire')!;
    const plates = cardOf(w, content, card)!.plates;
    expect(plates.map((p) => p.id)).toEqual(['bell', 'frugal', 'none']);
    for (const p of plates) expect(p.cost + p.name).not.toMatch(/\{\w+\}/);
    const g = greenOf(w);
    addEntity(w, 'well', { x: g.x, y: g.y + 12, z: 0, state: 'built', line: 0 });
    for (const p of alive(w)) p['doing'] = 'sleep';
    const child = alive(w).at(-1)!;
    child['born'] = (child['born'] as number) + 500;
    const defence = contextFor(w, sim, defenceSystem);
    defenceSystem.commands!['ringBell']!(
      defence,
      { kind: 'ringBell', data: { on: 1 } } as never,
      0,
    );
    burnFor(w, 3, true);
    expect(told(w, 'blaze.bell')).toHaveLength(1);
    const folk = alive(w).filter((p) => grown(w, content, p));
    expect(folk.map((p) => p['doing'])).toEqual(folk.map(() => 'bucket'));
    expect(child['doing']).not.toBe('bucket');
    burnFor(w, 400, true);
    expect(burningNow(w)).toEqual([]);
    defenceSystem.run!(contextFor(w, sim, defenceSystem));
    expect(told(w, 'defence.down').at(-1)!.data['why']).toBe('the fire is out');
  });

  it('sends one rescuer each to two who lie ill, and calls healers out of the line', () => {
    const { w, ctx } = valley();
    const a = house(w, 3, 3);
    const [ill, sick, ...rest] = alive(w);
    for (const [p, dx] of [
      [ill!, 1],
      [sick!, 3],
    ] as const) {
      Object.assign(p, { x: (a['x'] as number) + dx, y: (a['y'] as number) + 1, z: 0 });
      ensureBody(w, content, p)['down'] = 1;
    }
    const by = { x: (a['x'] as number) + 2, y: (a['y'] as number) + 6, z: 0 };
    for (const p of rest)
      Object.assign(p, by, { traits: [...content.wild.folk.bold], doing: '', path: [] });
    const blaze = light(ctx, a);
    answerFire(ctx, blaze);
    answerFire(ctx, blaze);
    const goers = w.entities['bucket']!.filter((b) => b['role'] === 'rescue');
    expect(goers.map((b) => b['who']).sort()).toEqual([ill!.id, sick!.id].sort());
    expect(new Set(goers.map((b) => b['person'])).size).toBe(2);
    // One in the line who is called to bind a wound leaves it.
    const third = rest.find((p) => !goers.some((b) => b['person'] === p.id))!;
    addEntity(w, 'bucket', {
      ...{ blaze: blaze.id, person: third.id, role: 'line', x: by.x, y: by.y, who: 0 },
    });
    third['job'] = 'bind';
    expect(fireRung(ctx, third)).toBe(false);
    expect(bucketOf(w, third.id)).toBeUndefined();
  });

  it('counts only its own losses: an older shell makes nobody homeless again', () => {
    const { w, ctx } = valley();
    const [owner, ...rest] = alive(w);
    const shell = house(w, 0, 0, 'wall-stone', owner!.id);
    const other = house(w, 20, 0, 'wall-stone', rest[0]!.id);
    sendAway(w);
    light(ctx, shell);
    burnFor(w, 400);
    owner!['status'] = 'alive';
    Object.assign(owner!, { x: (shell['x'] as number) - 12, y: shell['y'] });
    light(ctx, other);
    expect(thatchNow(ctx)).toEqual([]);
    burnFor(w, 400);
    const outs = told(w, 'blaze.out');
    expect(outs).toHaveLength(2);
    expect(outs[1]!.data['homeless']).toBe('');
  });
});
