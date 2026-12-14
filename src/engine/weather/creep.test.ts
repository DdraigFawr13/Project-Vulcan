// 6F Slice 7 done-whens (V-304): a new course needs a great flood and a low bank, with a line;
// the river still reaches the map's edge or a lake; a neck the flood covers is cut and the bend
// left a pond; field rows the river takes and a mill it leaves get their lines.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { TICKS_PER_DAY, WATER, type WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { buildSystem } from '../build/index.ts';
import { millOf } from '../build/index.ts';
import { planMilling } from '../build/mill.ts';
import { riverTook } from '../build/rivertook.ts';
import { createSim, createWorld } from '../index.ts';
import { strandedWater } from '../map/checks.ts';
import { contextFor } from '../sim/system.ts';
import { corridorOf } from './corridor.ts';
import { creepOf, neckOf } from './creep.ts';
import { riverDay } from './river.ts';
import { weatherSystem } from './index.ts';

const RIVER = WATER.indexOf('river');
const LAKE = WATER.indexOf('lake');
const dials = game.seasons.river;
const sim = createSim(game);
const fresh = () => Object.assign(createWorld(sim, 'smoke'), { tick: 5 * TICKS_PER_DAY });
const lines = (w: WorldState, type: string) => w.log.filter((l) => l.type === type);

/** A flood standing `above` cm over the banks at its crest, run until it tops. */
function floodTo(w: WorldState, above: number) {
  const day = () => {
    const ctx = contextFor(w, sim, weatherSystem);
    ctx.state['wet'] = 0;
    riverDay(ctx, 0);
    return ctx;
  };
  let ctx = day();
  ctx.state['river'] = Math.floor(((dials.bank + above) * 10) / dials.keep) + 1;
  for (let k = 0; k < 3; k += 1) ctx = day();
  return ctx;
}

describe('rivers that move (6F Slice 7)', () => {
  it('a great flood takes low bank on the bends and leaves sand, and the river still reaches', () => {
    const w = fresh();
    const stranded = strandedWater(w.map);
    const before = Uint8Array.from(w.map.water);
    const ctx = floodTo(w, dials.great.over + 40);
    const [taken] = lines(w, 'weather.bankTaken');
    expect(taken).toBeDefined();
    expect(taken!.causes).toEqual([lines(w, 'weather.floodTop')[0]!.id]);
    expect(ctx.state['moved']).toBe(taken!.id);
    const now = [...w.map.water.keys()].filter((i) => w.map.water[i] !== before[i]);
    expect(now.length).toBe((taken!.data['tiles'] as number) + (taken!.data['sand'] as number));
    for (const i of now) {
      expect(w.map.tileCauses[i]).toBe(taken!.id);
      expect(w.map.built[i]).toBe(0);
    }
    expect(strandedWater(w.map)).toBeLessThanOrEqual(stranded);
    // The corridor is the moved river's.
    const river = new Set(corridorOf(game, w.map).river);
    for (const i of now) expect(river.has(i)).toBe(w.map.water[i] === RIVER);
    // Ground with a building part on it stands: the same flood beside a wall takes nothing there.
    const bank = now.find((i) => w.map.water[i] === RIVER)!;
    const walled = fresh();
    walled.map.built[bank] = 1;
    floodTo(walled, dials.great.over + 40);
    expect(walled.map.water[bank]).toBe(before[bank]);
  });

  it('a flood no higher than one the valley has seen, or under the bar, moves nothing', () => {
    const low = fresh();
    floodTo(low, dials.great.over - 10);
    expect(lines(low, 'weather.bankTaken')).toHaveLength(0);
    const seen = fresh();
    contextFor(seen, sim, weatherSystem).state['line'] = dials.bank + 200;
    floodTo(seen, dials.great.over + 40);
    expect(lines(seen, 'weather.bankTaken')).toHaveLength(0);
  });

  it('takes the bank on the outside of a bend and leaves sand on the inside', () => {
    // A river two tiles wide down from the top edge, turning east to the right edge.
    const [width, height] = [30, 30];
    const water = new Uint8Array(width * height);
    for (let y = 0; y < 16; y += 1) water[y * width + 10] = water[y * width + 11] = RIVER;
    for (let x = 10; x < width; x += 1) water[14 * width + x] = water[15 * width + x] = RIVER;
    const w = { map: { width, height, water } } as unknown as WorldState;
    const under = [...water.keys()].filter((i) => !water[i]);
    const { take, sand } = creepOf(w, game, under, new Set());
    expect(take.length).toBeGreaterThan(0);
    expect(sand.length).toBe(take.length);
    const xy = (i: number) => [i % width, Math.floor(i / width)] as const;
    // The outside is south-west of the turn, the inside the corner of land north-east of it.
    for (const i of take) {
      const [x, y] = xy(i);
      expect(x < 10 || y > 15).toBe(true);
      expect(Math.abs(x - 10) + Math.abs(y - 15)).toBeLessThan(8);
    }
    for (const i of sand) {
      const [x, y] = xy(i);
      expect(x >= 11 && y <= 14).toBe(true);
    }
  });

  it('never leaves sand where it would cut water off from the edge', () => {
    // A spring feeding a river two tiles wide down to the bottom edge, every bank tile flooded:
    // sand at the river's head beside the spring would cut the spring off.
    const [width, height] = [20, 30];
    const water = new Uint8Array(width * height);
    water[3 * width + 10] = WATER.indexOf('spring');
    for (let y = 4; y < height; y += 1) water[y * width + 10] = water[y * width + 11] = RIVER;
    const w = { map: { width, height, water } } as unknown as WorldState;
    const loose = { ...dials, great: { ...dials.great, bend: 1 } };
    const content = { ...game, seasons: { ...game.seasons, river: loose } };
    const under = [...water.keys()].filter((i) => !water[i]);
    const { take, sand } = creepOf(w, content, under, new Set());
    expect(take.length).toBe(sand.length);
    expect(take.length).toBeGreaterThan(0);
    const after = Uint8Array.from(water);
    for (const i of take) after[i] = RIVER;
    for (const i of sand) after[i] = 0;
    expect(strandedWater({ width, height, water: after })).toBe(0);
  });

  it('cuts a neck the flood covers, leaving the skipped bend a pond', () => {
    // A lake at the top left, a river down from it, round a long bend and off the right edge.
    const [width, height] = [40, 40];
    const water = new Uint8Array(width * height);
    const at = (x: number, y: number) => y * width + x;
    for (let y = 0; y < 4; y += 1) for (let x = 2; x < 9; x += 1) water[at(x, y)] = LAKE;
    for (let y = 4; y <= 30; y += 1) water[at(5, y)] = RIVER;
    for (let x = 5; x <= 14; x += 1) water[at(x, 30)] = RIVER;
    for (let y = 10; y <= 30; y += 1) water[at(14, y)] = RIVER;
    for (let x = 14; x < width; x += 1) water[at(x, 10)] = RIVER;
    const w = { map: { width, height, water } } as unknown as WorldState;
    const wet = new Set<number>();
    for (let i = 0; i < width * height; i += 1) if (!water[i]) wet.add(i);
    const found = neckOf(w, game, wet, new Set())!;
    expect(found).toBeDefined();
    expect(found.cut.length).toBeLessThanOrEqual(dials.great.neck);
    for (const i of found.cut) expect(water[i]).toBe(0);
    const after = Uint8Array.from(water);
    for (const i of found.cut) after[i] = RIVER;
    for (const i of found.pond) after[i] = LAKE;
    expect(found.pond.length).toBeGreaterThanOrEqual(dials.great.skip);
    expect(strandedWater({ width, height, water: after })).toBe(0);
    // Held ground (a building) is never cut; a dry neck is not cut.
    expect(neckOf(w, game, new Set(), new Set())).toBeUndefined();
    expect(neckOf(w, game, wet, new Set(found.cut))?.cut ?? []).not.toEqual(found.cut);
  });

  it('field rows under the moved river are lost with a line; a mill it left is stranded', () => {
    const w = fresh();
    const ctx = contextFor(w, sim, buildSystem);
    const line = ctx.emit('weather.bankTaken', { causes: [], data: { tiles: 1, sand: 0 } });
    const land = [...w.map.water.keys()].filter((i) => !w.map.water[i]).slice(0, 3);
    const f = addEntity(w, 'field', {
      state: 'fallow',
      crop: '',
      tiles: land,
      done: [],
      at: land[0]!,
    });
    w.map.water[land[0]!] = RIVER;
    w.systems['weather']!['moved'] = line;
    riverTook(ctx);
    const [took] = lines(w, 'field.riverTook');
    expect(took!.causes).toContain(line);
    expect(took!.data['tiles']).toBe(1);
    expect(w.entities['field']!.find((r) => r.id === f)!['tiles']).toEqual(land.slice(1));
    // A built mill whose wheel's water is sand now stands for good, and a new one may be wanted.
    const wheel = [...w.map.water.keys()].find((i) => w.map.water[i] === RIVER)!;
    const built = ctx.emit('build.millBuilt', { causes: [] });
    addEntity(w, 'mill', { x: 0, y: 0, w: 1, h: 1, wheel, state: 'built', built, stood: 0 });
    planMilling(ctx, { x: w.map.startX, y: w.map.startY, z: 0 });
    expect(lines(w, 'mill.stranded')).toHaveLength(0);
    w.map.water[wheel] = 0;
    w.map.tileCauses[wheel] = line;
    planMilling(ctx, { x: w.map.startX, y: w.map.startY, z: 0 });
    expect(lines(w, 'mill.stranded')[0]!.causes).toEqual([line, built]);
    expect(millOf(w)).toBeUndefined();
  });
});
