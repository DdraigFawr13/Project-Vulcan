// 6F Slice 2 done-whens (V-283): every hard-weather line cites the spell behind it and fires only
// in its own weather (a drought in the growing months after three dry weeks, counting dry days
// before them, a gale on a harsh
// spell's warm wet day, once a spell); the pass shuts after weeks of snow and opens after; built
// things and fields answer the lines (thatch torn off, a strip of a field flattened, rows withered
// in a long drought; streams, then the wells, highest first, fail in a longer one); a rockfall leaves its stone below the crag.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { clockAt, TICKS_PER_DAY, TICKS_PER_HOUR, WATER, type WorldState } from '../core/index.ts';
import type { Spot } from '../paths/index.ts';
import { addEntity } from '../entity/index.ts';
import { buildSystem, housesOf, waterSpots, WELL } from '../build/index.ts';
import { clearBlight, tickBlight } from '../build/blight.ts';
import { stormDamage } from '../build/storms.ts';
import { wellsDry } from '../build/welldry.ts';
import { placeHouse } from '../build/houses.ts';
import { roofsWanted } from '../build/roofs.ts';
import { createSim, createWorld, SYSTEMS } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { around, kindsOf, stormDay, treeTiles } from './events.ts';
import { stormHour } from './sky.ts';
import { passShut, weatherSystem } from './index.ts';

const kindOf = (id: string) => game.weather.findIndex((k) => k.id === id);
const sim = createSim(game);
const lines = (w: WorldState, type: string) => w.log.filter((l) => l.type === type);
const months = game.calendar.monthNames;

/** The first tick on or after `from` that falls in month `name`. */
function inMonth(name: string, from = 0): number {
  let t = from;
  while (months[clockAt(t, game.calendar).month] !== name) t += TICKS_PER_DAY;
  return t;
}

/** A day of hard weather alone, with the day set: midnight, then the storm hour. */
function night(w: WorldState, day: { kind: string; wet: 0 | 1; temp: number }) {
  const ctx = contextFor(w, sim, weatherSystem);
  Object.assign(ctx.state, { kind: kindOf(day.kind), wet: day.wet, temp: day.temp });
  stormDay(ctx);
  const hour = game.seasons.storms.hour * TICKS_PER_HOUR;
  w.tick += hour;
  stormHour(ctx);
  w.tick += TICKS_PER_DAY - hour;
  return ctx;
}

const fresh = (month: string) => {
  const w = createWorld(sim, 'anvil');
  w.tick = inMonth(month);
  return w;
};

/** A sown field of barley on `tiles`. */
function field(w: WorldState, tiles: number[]) {
  const id = addEntity(w, 'field', {
    ...{ crop: 'barley', state: 'sown', tiles, done: [], sown: 0, line: 0, last: 0 },
    ...{ took: 0, why: '', sent: 0, leave: 0, got: 0, kept: 0, reapers: [], noSeed: 0 },
    ...{ course: 0, prev: '', rested: 0, wline: 0, straw: 0, farmer: 0, ...clearBlight() },
    at: tiles[0]!,
  });
  return w.entities['field']!.find((f) => f.id === id)!;
}

describe('hard weather (6F Slice 2)', () => {
  it('names only months of the calendar', () => {
    const { drought, thunder } = game.seasons.storms;
    for (const m of [drought.from, drought.to, drought.witherTo, thunder.from, thunder.to])
      expect(months).toContain(m);
  });

  it('a drought comes after three dry weeks in the growing months only, and ends on rain', () => {
    const d = game.seasons.storms.drought;
    const late = fresh('Mistmonth');
    for (let k = 0; k < d.days + 5; k += 1) night(late, { kind: 'dry', wet: 0, temp: 15 });
    expect(lines(late, 'weather.drought')).toHaveLength(0);
    const w = fresh(d.from);
    let ctx = night(w, { kind: 'dry', wet: 0, temp: 20 });
    for (let k = 1; k < d.days; k += 1) ctx = night(w, { kind: 'dry', wet: 0, temp: 20 });
    const [drought] = lines(w, 'weather.drought');
    expect(drought!.causes).toEqual([ctx.state['spell']]);
    expect(drought!.data['days']).toBe(d.days);
    night(w, { kind: 'wet', wet: 1, temp: 15 });
    expect(lines(w, 'weather.droughtEnded')[0]!.causes).toContain(drought!.id);
  });

  it('a dry spell begun before the growing months is a drought on their first day (V-318)', () => {
    const d = game.seasons.storms.drought;
    const w = createWorld(sim, 'anvil');
    w.tick = inMonth(d.from) - (d.days + 4) * TICKS_PER_DAY;
    while (months[clockAt(w.tick, game.calendar).month] !== d.from)
      night(w, { kind: 'dry', wet: 0, temp: 20 });
    expect(lines(w, 'weather.drought')).toHaveLength(0);
    night(w, { kind: 'dry', wet: 0, temp: 20 });
    const [drought] = lines(w, 'weather.drought');
    expect(drought!.data['days']).toBe(d.days + 5);
  });

  it('a long drought shrinks the streams to pools, then dries the wells highest first', () => {
    const d = game.seasons.storms.drought;
    const w = fresh(d.from);
    const stream = WATER.indexOf('stream');
    const streams = (spots: Spot[]) =>
      spots.filter((s) => w.map.water[s.y * w.map.width + s.x] === stream);
    const land = [...w.map.tiles.keys()].filter((i) => !w.map.water[i]);
    const top = land.reduce((a, i) => (w.map.elevation[i]! > w.map.elevation[a]! ? i : a));
    const at = (i: number) => ({ x: i % w.map.width, y: Math.floor(i / w.map.width) });
    const low = land.reduce((a, i) => (w.map.elevation[i]! < w.map.elevation[a]! ? i : a));
    for (const i of [low, top])
      addEntity(w, 'furniture', { kind: WELL, state: 'built', ...at(i), z: 0 });
    const wells = () => waterSpots(w, game).filter((s) => !w.map.water[s.y * w.map.width + s.x]);
    const day = (wet: 0 | 1) => {
      night(w, { kind: wet ? 'wet' : 'dry', wet, temp: wet ? 15 : 20 });
      wellsDry(contextFor(w, sim, buildSystem));
    };
    expect(streams(waterSpots(w, game)).length).toBeGreaterThan(0);
    for (let k = 0; k < d.days + d.streams; k += 1) day(0);
    const [drought] = lines(w, 'weather.drought');
    const [shrank] = lines(w, 'weather.streamsLow');
    expect(shrank!.causes).toEqual([drought!.id]);
    expect(streams(waterSpots(w, game))).toHaveLength(0);
    for (let k = d.streams; k < d.well; k += 1) day(0);
    const [first] = lines(w, 'build.wellDry');
    expect(first!.causes).toEqual([shrank!.id]);
    expect(first!.data).toMatchObject({ ...at(top), left: '; one still gives water' });
    expect(wells()).toEqual([{ ...at(low), z: 0 }]);
    for (let k = 0; k < d.streams; k += 1) day(0);
    expect(lines(w, 'build.wellDry')).toHaveLength(2);
    expect(wells()).toHaveLength(0);
    day(1);
    expect(wells()).toHaveLength(2);
    expect(streams(waterSpots(w, game)).length).toBeGreaterThan(0);
  });

  it('a gale blows only on a harsh spell warm enough for rain, once a spell, felling trees', () => {
    const g = game.seasons.storms.gale;
    const w = fresh('Leaffall');
    for (let k = 0; k < 60; k += 1) night(w, { kind: 'mild', wet: 1, temp: 8 });
    for (let k = 0; k < 60; k += 1) night(w, { kind: 'harsh', wet: 1, temp: g.warm - 1 });
    expect(lines(w, 'weather.gale')).toHaveLength(0);
    let ctx = night(w, { kind: 'harsh', wet: 1, temp: g.warm });
    for (let k = 0; k < 60; k += 1) ctx = night(w, { kind: 'harsh', wet: 1, temp: g.warm });
    const gales = lines(w, 'weather.gale');
    expect(gales).toHaveLength(1);
    expect(gales[0]!.causes).toEqual([ctx.state['spell']]);
    const logs = [...w.map.tileCauses.keys()].filter((i) => w.map.tileCauses[i] === gales[0]!.id);
    expect(logs).toHaveLength(gales[0]!.data['trees'] as number);
    for (const i of logs) expect(game.features[w.map.features[i]! - 1]!.kind).toBe('log');
  });

  it('the pass shuts after six weeks of snow on most of the land, and opens when it goes', () => {
    const s = game.seasons.storms.snowedIn;
    const w = fresh('Deepwinter');
    const land = [...w.map.tiles].filter((t) => !game.terrain.kinds[t]!.water).length;
    const snowy = { kind: 'harsh', wet: 0 as const, temp: -6 };
    w.systems['weather']!['snowLand'] = Math.ceil(land * s.share) - 1;
    for (let k = 0; k < s.days + 2; k += 1) night(w, snowy);
    expect(passShut(w)).toBe(false);
    w.systems['weather']!['snowLand'] = land;
    for (let k = 0; k < s.days - 1; k += 1) night(w, snowy);
    expect(passShut(w)).toBe(false);
    night(w, snowy);
    expect(passShut(w)).toBe(true);
    expect(lines(w, 'weather.snowedIn')).toHaveLength(1);
    w.systems['weather']!['snowLand'] = 0;
    night(w, { kind: 'mild', wet: 0, temp: 4 });
    expect(passShut(w)).toBe(false);
    expect(lines(w, 'weather.passOpen')[0]!.data['days']).toBe(1);
  });

  it('a rockfall after a hard frost thaws leaves its stone below the crag, citing the thaw', () => {
    const rich = {
      ...game,
      seasons: {
        ...game.seasons,
        storms: {
          ...game.seasons.storms,
          rockfall: { ...game.seasons.storms.rockfall, perThousand: 1000, most: 1 },
        },
      },
    };
    const own = createSim(rich, SYSTEMS);
    const w = createWorld(own, 'anvil');
    const ctx = contextFor(w, own, weatherSystem);
    const r = rich.seasons.storms.rockfall;
    Object.assign(ctx.state, { kind: kindOf('mild'), wet: 0, temp: r.warm, lastTemp: r.cold });
    stormDay(ctx);
    const [rock] = lines(w, 'weather.rockfall');
    expect(rock!.data['why']).toContain(`${r.cold}`);
    const at = (rock!.data['y'] as number) * w.map.width + (rock!.data['x'] as number);
    expect(w.map.tileCauses[at]).toBe(rock!.id);
  });

  it('hail flattens a strip of one field, citing its line, once', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, buildSystem);
    const width = w.map.width;
    const tiles = Array.from({ length: 12 }, (_, k) => 100 * width + 100 + k);
    const f = field(w, tiles);
    const weather = w.systems['weather']!;
    Object.assign(weather, { hail: w.begunEvent });
    w.tick = TICKS_PER_HOUR;
    stormDamage(ctx);
    const [hailed] = lines(w, 'field.hailed');
    expect(hailed!.causes[0]).toBe(w.begunEvent);
    const lost = f['drowned'] as number[];
    const n = Math.round((12 * game.seasons.storms.thunder.flatten) / 100);
    expect(lost).toHaveLength(n);
    // A strip: the lost rows sit side by side.
    expect(Math.max(...lost) - Math.min(...lost)).toBe(n - 1);
    expect(hailed!.data).toMatchObject({ tiles: n, left: 12 - n });
    // The same line is answered once.
    stormDamage(ctx);
    expect(lines(w, 'field.hailed')).toHaveLength(1);
  });

  it('a gale tears thatch off whole, but slate holds; the roof is wanted again', () => {
    const wild = {
      ...game,
      seasons: {
        ...game.seasons,
        storms: { ...game.seasons.storms, gale: { ...game.seasons.storms.gale, thatch: 1 } },
      },
    };
    const own = createSim(wild, SYSTEMS);
    const w = createWorld(own, 'anvil');
    const ctx = contextFor(w, own, buildSystem);
    const size = game.buildings.house.sizes[0]!;
    const wall = game.buildings.parts.find((p) => p.id === 'wall-stone')!;
    const [x, y] = [w.map.width >> 1, w.map.height >> 1];
    const put = (dx: number) =>
      placeHouse(
        ctx,
        { x: x + dx, y, w: 4, h: 4, door: { x: x + dx + 1, y, z: 0 }, rise: 0, far: 0, trees: [] },
        ...[size, wall, 1, { why: 'test' }],
      );
    const [thatched, slated] = [put(0), put(5)];
    for (const h of housesOf(w)) {
      h['state'] = 'built';
      h['roof'] = h.id === thatched ? 'thatch' : 'slate';
    }
    w.systems['weather']!['gale'] = w.begunEvent;
    w.tick = TICKS_PER_HOUR;
    stormDamage(ctx);
    const roofOf = (id: number) => housesOf(w).find((h) => h.id === id)!['roof'];
    expect([roofOf(thatched), roofOf(slated)]).toEqual(['', 'slate']);
    expect(lines(w, 'build.roofStripped')[0]!.causes).toEqual([w.begunEvent]);
    expect(roofsWanted(w, wild).map((h) => h.id)).toContain(thatched);
  });

  it('in a long drought the far rows nobody watered wither, with a line citing it', () => {
    const d = game.seasons.storms.drought;
    const w = createWorld(sim, 'anvil');
    w.tick = inMonth(d.from);
    const ctx = contextFor(w, sim, buildSystem);
    const width = w.map.width;
    const far = [...w.map.tiles.keys()].filter((i) => {
      const [x, y] = [i % width, Math.floor(i / width)];
      return x > 10 && y > 10 && x < width - 10 && y < w.map.height - 10;
    });
    // Rows far from any drinkable water.
    const kinds = game.terrain.kinds;
    const dry = far.find((i) =>
      [0, 1, 2, 3].every((k) => {
        for (let r = -8; r <= 8; r += 1)
          for (let c = -8; c <= 8; c += 1)
            if (kinds[w.map.tiles[i + k + r * width + c]!]!.drinkable) return false;
        return true;
      }),
    )!;
    const f = field(w, [dry, dry + 1, dry + 2, dry + 3]);
    f['watered'] = [dry];
    const drought = w.begunEvent;
    Object.assign(w.systems['weather']!, { drought, droughtDays: d.days + d.wither });
    Object.assign(ctx.state, { wasDry: 1, blightDay: 0 });
    tickBlight(ctx, [f]);
    const [withered] = lines(w, 'field.withered');
    expect(withered!.causes[0]).toBe(drought);
    expect(f['drowned']).toEqual([dry + 1, dry + 2, dry + 3]);
  });

  it('lightning strikes one of the few highest lone trees, not always the highest (V-318)', () => {
    const among = game.seasons.storms.thunder.among;
    const w = fresh('Highsun');
    const ctx = contextFor(w, sim, weatherSystem);
    const map = w.map;
    const { tree } = kindsOf(game);
    const ranks: number[] = [];
    for (let k = 0; k < 8; k += 1) {
      const trees = treeTiles(ctx);
      const lone = trees.filter((i) => !around(map, i).some((j) => tree.has(map.features[j]!)));
      const pool = (lone.length ? lone : trees).sort(
        (a, b) => map.elevation[b]! - map.elevation[a]! || a - b,
      );
      w.tick = Math.floor(w.tick / TICKS_PER_DAY + 1) * TICKS_PER_DAY;
      w.tick += game.seasons.storms.hour * TICKS_PER_HOUR;
      ctx.state['boltDue'] = 1;
      stormHour(ctx);
      const bolt = ctx.state['bolt']!;
      ranks.push(pool.findIndex((i) => map.tileCauses[i] === bolt));
    }
    expect(ranks.every((r) => r >= 0 && r < among)).toBe(true);
    expect(ranks.some((r) => r > 0)).toBe(true);
  });
});
