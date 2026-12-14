// 6F Slice 1 done-whens (V-275): a spate's line cites the days of rain behind it, and nobody
// wades the river in spate but by a bridge; a tile floods only when it is low enough and joined by
// water to the river; flooded rows and goods on the floor are lost with a line, stone is not;
// the water drains, leaves silt and a richer yield, and the flood's lines say so.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { TICKS_PER_DAY, WATER, yearNow, type WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { tileYield, yieldAt } from '../build/index.ts';
import { clearBlight } from '../build/blight.ts';
import { drownFields } from '../build/flooded.ts';
import { floodHomes } from '../build/floodhomes.ts';
import { placeHouse } from '../build/houses.ts';
import { finishPlan, plansOf } from '../build/plans.ts';
import { bedSpot, housesOf } from '../build/index.ts';
import { buildSystem } from '../build/index.ts';
import { goodsSystem, itemsOf, layItem } from '../goods/index.ts';
import { spoilFlooded } from '../goods/flooded.ts';
import { walkAt } from '../paths/index.ts';
import { createSim, createWorld } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { peopleSystem } from '../people/index.ts';
import { wadeHome } from '../people/wade.ts';
import { corridorOf, underWater } from './corridor.ts';
import { riverDay } from './river.ts';
import { weatherSystem } from './index.ts';

const RIVER = WATER.indexOf('river');
const dials = game.seasons.river;
const sim = createSim(game);
/** The same content with no great floods (6F Slice 7), for the drain and silt alone. */
const calm = createSim({
  ...game,
  seasons: { ...game.seasons, river: { ...dials, great: { ...dials.great, over: 100_000 } } },
});
/** The smoke valley, five days into its first year (a year's first day fades silt). */
const fresh = () => Object.assign(createWorld(sim, 'smoke'), { tick: 5 * TICKS_PER_DAY });
const lines = (w: WorldState, type: string) => w.log.filter((l) => l.type === type);
const sides = (w: WorldState, i: number) => [i - 1, i + 1, i - w.map.width, i + w.map.width];

/** One weather midnight of the river alone, with today's rain set. */
function day(w: WorldState, wet: 0 | 1, on = sim) {
  const ctx = contextFor(w, on, weatherSystem);
  ctx.state['wet'] = wet;
  ctx.state['kind'] = game.weather.findIndex((k) => k.id === 'wet');
  riverDay(ctx, 0);
  return ctx;
}

describe('the river level (6F Slice 1)', () => {
  it('goes into spate after days of rain, cites them, and shuts the river but for a bridge', () => {
    const w = fresh();
    let ctx = day(w, 1);
    let rained = 1;
    for (; rained < 20 && !ctx.state['spate']; rained += 1) ctx = day(w, 1);
    expect(ctx.state['river']).toBeGreaterThanOrEqual(dials.spate);
    const [spate] = lines(w, 'weather.spate');
    expect(spate!.causes).toContain(ctx.state['spell']);
    expect(spate!.data['rain']).toBe(Math.min(dials.days, rained));
    const river = corridorOf(game, w.map).river;
    const ford = river.find((i) => !w.map.built[i])!;
    expect(walkAt(game, w.map, 0, ford)).toBe(0);
    // A bridge span stands above the water.
    w.map.built[ford] = game.buildings.parts.findIndex((p) => p.id === 'bridge-wood') + 1;
    expect(walkAt(game, w.map, 0, ford)).toBeGreaterThan(0);
    w.map.built[ford] = 0;
    // Dry days bring it down: wadeable again, with a line citing the spate.
    for (let k = 0; k < 20 && ctx.state['spate']; k += 1) ctx = day(w, 0);
    expect(walkAt(game, w.map, 0, ford)).toBeGreaterThan(0);
    expect(lines(w, 'weather.spateOver')[0]!.causes).toEqual([spate!.id]);
  });

  it('floods a tile only when low enough and joined to the river by water', () => {
    const w = fresh();
    const corridor = corridorOf(game, w.map);
    const above = 150;
    const wet = new Set(underWater(w.map, corridor, above));
    expect(wet.size).toBeGreaterThan(0);
    for (const i of wet) {
      expect(corridor.over[i]).toBeLessThan(above);
      expect(sides(w, i).some((j) => wet.has(j) || w.map.water[j] === RIVER)).toBe(true);
    }
    // A low tile ringed by a high bank stays dry: cut it off and the water cannot reach it.
    const low = [...wet].find((i) => sides(w, i).every((j) => w.map.water[j] !== RIVER))!;
    const ringed = fresh();
    const map = { ...ringed.map, elevation: Int16Array.from(ringed.map.elevation) };
    for (const j of sides(ringed, low)) map.elevation[j] = map.elevation[low]! + 50;
    const after = underWater(map, corridorOf(game, map), above);
    expect(after).not.toContain(low);
    expect(corridorOf(game, map).over[low]).toBe(corridor.over[low]);
  });

  it('drowns the rows under water and spoils grain on the floor, but not stone', () => {
    const w = fresh();
    const ctx = day(w, 0);
    const wet = underWater(w.map, corridorOf(game, w.map), 200);
    const [a, b, c] = wet;
    for (const i of [a!, b!]) w.map.wet[i] = 3;
    Object.assign(ctx.state, { wetTiles: 2, floodLine: w.begunEvent });
    const row = addEntity(w, 'field', {
      ...{ crop: 'barley', state: 'sown', tiles: [a!, c!], done: [], sown: 0, line: 0, last: 0 },
      ...{ took: 0, why: '', sent: 0, leave: 0, got: 0, kept: 0, reapers: [], noSeed: 0 },
      ...{ course: 0, prev: '', rested: 0, wline: 0, straw: 0, farmer: 0, ...clearBlight() },
      at: a!,
    });
    const field = w.entities['field']!.find((f) => f.id === row)!;
    drownFields(contextFor(w, sim, buildSystem));
    expect(field['drowned']).toEqual([a]);
    expect(tileYield(w, game, field, 100, a!)).toBe(0);
    expect(tileYield(w, game, field, 100, c!)).toBeGreaterThan(0);
    expect(lines(w, 'field.drowned')[0]!.data).toMatchObject({ tiles: 1, left: 1 });
    const [x, y] = [b! % w.map.width, Math.floor(b! / w.map.width)];
    layItem(w, { kind: 'grain', count: 12, x, y, z: 0, made: 0 });
    layItem(w, { kind: 'stone', count: 5, x, y, z: 0, made: 0 });
    spoilFlooded(contextFor(w, sim, goodsSystem));
    const left = itemsOf(w).filter((it) => it['x'] === x && it['y'] === y);
    expect(left.map((it) => it['kind'])).toEqual(['stone']);
    expect(lines(w, 'goods.floodSpoiled')[0]!.data['what']).toBe('12 grain');
  });

  it('drains a day for each 30 cm, leaves silt and a richer yield, and says so', () => {
    // No flood is great enough to move the river here (a great flood: creep.test.ts).
    const w = Object.assign(createWorld(calm, 'smoke'), { tick: 5 * TICKS_PER_DAY });
    let ctx = day(w, 0, calm);
    ctx.state['river'] = Math.floor(((dials.bank + 120) * 10) / dials.keep) + 1;
    ctx = day(w, 0, calm);
    const flood = lines(w, 'weather.flood')[0]!;
    const wet = corridorOf(game, w.map).tiles.filter((i) => w.map.wet[i]! > 0);
    expect(wet.length).toBe(ctx.state['wetTiles']);
    expect(w.map.tileCauses[wet[0]!]).toBe(flood.id);
    const poor = wet.find((i) => w.map.fertility[i]! < 30)!;
    const before = yieldAt(w, game, 100, poor);
    for (let k = 0; k < 40 && ctx.state['wetTiles']; k += 1) ctx = day(w, 0, calm);
    expect(ctx.state['wetTiles']).toBe(0);
    expect(lines(w, 'weather.floodTop')).toHaveLength(1);
    const fell = lines(w, 'weather.floodFell')[0]!;
    expect(fell.causes).toEqual([flood.id]);
    expect(fell.data['tiles']).toBe(wet.length);
    expect(w.map.silt[wet[0]!]).toBe(dials.silt.years);
    expect(yieldAt(w, game, 100, poor)).toBeGreaterThan(before);
    expect(ctx.state['line']).toBeGreaterThan(dials.bank);
  });

  it('drives sleepers from a flooded home, and its clay walls fall after three days', () => {
    const w = fresh();
    const ctx = contextFor(w, sim, buildSystem);
    const part = (id: string) => game.buildings.parts.find((p) => p.id === id)!;
    const size = game.buildings.house.sizes[0]!;
    const t = underWater(w.map, corridorOf(game, w.map), 200)[0]!;
    const [x, y] = [t % w.map.width, Math.floor(t / w.map.width)];
    const at = (dx: number, wall: string) =>
      placeHouse(
        ctx,
        { x: x + dx, y, w: 4, h: 4, door: { x: x + dx + 1, y, z: 0 }, rise: 0, far: 0, trees: [] },
        size,
        part(wall),
        1,
        {
          why: 'test',
        },
      );
    const [daub, stone] = [at(0, 'wall-daub'), at(5, 'wall-stone')];
    for (const p of plansOf(w).filter((r) => r['state'] === 'plan')) finishPlan(ctx, p, 1);
    for (const h of housesOf(w)) h['state'] = 'built';
    const floor = bedSpot(w, game)!;
    expect(floor).toBeDefined();
    for (let dy = 0; dy < 4; dy += 1)
      for (let dx = 0; dx < 9; dx += 1) w.map.wet[(y + dy) * w.map.width + x + dx] = 9;
    Object.assign(w.systems['weather']!, { wetTiles: 36, floodLine: w.begunEvent });
    // No floor under water is offered to sleep on.
    expect(bedSpot(w, game)).toBeUndefined();
    for (let k = 0; k < game.seasons.river.fallDays; k += 1) floodHomes(ctx);
    expect(lines(w, 'build.homeFlooded')).toHaveLength(2);
    const fell = lines(w, 'build.wallsFell');
    expect(fell).toHaveLength(1);
    const walls = (house: number, state: string) =>
      plansOf(w).filter(
        (p) => p['house'] === house && p['state'] === state && p['part'] !== 'door',
      );
    expect(walls(daub, 'plan').length).toBe(fell[0]!.data['count']);
    expect(
      walls(daub, 'plan').every(
        (p) => !w.map.built[(p['y'] as number) * w.map.width + (p['x'] as number)],
      ),
    ).toBe(true);
    expect(walls(stone, 'plan')).toHaveLength(0);
  });

  it('a grown-up cut off at dusk wades the river in spate, citing it; a child never tries', () => {
    const w = fresh();
    const ctx = contextFor(w, sim, peopleSystem);
    const map = w.map;
    const river = corridorOf(game, map).river;
    for (const i of river) map.wet[i] = 1;
    Object.assign(w.systems['weather']!, { spate: 1, spateLine: w.begunEvent });
    // A river tile with open ground straight across on both sides.
    let bank = -1;
    let land = -1;
    for (const r of river) {
      if (map.water[r - 1] || !walkAt(game, map, 0, r - 1)) continue;
      let k = 1;
      while (k < 8 && map.water[r + k] === RIVER) k += 1;
      if (!map.water[r + k] && walkAt(game, map, 0, r + k)) [bank, land] = [r - 1, r + k];
      if (bank >= 0) break;
    }
    const spot = (i: number) => ({ x: i % map.width, y: Math.floor(i / map.width), z: 0 });
    const p = w.entities['person']!.find((q) => q['status'] === 'alive')!;
    Object.assign(p, spot(bank), { path: [] });
    const child = { ...p, born: yearNow(w, game), race: game.races[0]!.id };
    expect(wadeHome(ctx, child, spot(land))).toBe(false);
    expect(wadeHome(ctx, p, spot(land))).toBe(true);
    const [line] = w.log.filter((l) => l.type.startsWith('people.') && /wade|swept/i.test(l.type));
    expect(line!.causes).toEqual([w.begunEvent]);
    expect(line!.data['why']).toBe(dials.crossing.why);
    if (line!.type !== 'people.sweptAway')
      expect([p['x'], p['y']]).toEqual([spot(land).x, spot(land).y]);
  });
});
