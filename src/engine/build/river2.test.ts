// 6F Slice 3 part 2 (V-287's defaults): a wooden bridge a year old wants stone once a mason lives
// here, citing the bridge laid, and only then; a well a flood stands over is foul, a drink there
// a foul drink naming the flood, until a builder cleans it with nobody told to; a great flood may
// leave a find on the silt, found with a line citing the flood.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { TICKS_PER_DAY, type WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { allLines, createSim, createWorld, step } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { corridorOf } from '../weather/index.ts';
import { cleaningWell, takeUpWellCleaning } from '../crafts/index.ts';
import { spotPlaces } from '../land/places.ts';
import { layFind, rollFind } from './floodfind.ts';
import { BRIDGE, fordsOf, STONE_BRIDGE } from './fords.ts';
import { foulWellAt, foulWells, foulWellsDaily } from './foulwell.ts';
import { planStoneBridge } from './stonebridge.ts';
import { buildSystem } from './system.ts';
import { plansOf } from './plans.ts';

const sim = createSim(game);
const lines = (w: WorldState, type: string) => allLines(w).filter((l) => l.type === type);
const YEAR = game.calendar.daysPerMonth * game.calendar.monthsPerYear * TICKS_PER_DAY;
const people = (w: WorldState) => w.entities['person'] ?? [];

describe('living with the river, part 2 (6F Slice 3)', () => {
  it('a wooden bridge a year old wants stone only once a mason lives here', () => {
    const w = createWorld(sim, 'smoke');
    const ctx = contextFor(w, sim, buildSystem);
    const g = corridorOf(game, w.map).river[0]!;
    addEntity(w, 'ford', { tiles: [g], kind: BRIDGE, walks: 30, state: 'built', line: 1, laid: 1 });
    for (const p of people(w)) p['trade'] = 'woodworking';
    planStoneBridge(ctx);
    w.tick += YEAR;
    planStoneBridge(ctx);
    expect(lines(w, 'build.stoneWanted')).toHaveLength(0);
    const mason = people(w)[0]!;
    mason['trade'] = game.seasons.living.stone.trade;
    w.tick += TICKS_PER_DAY;
    planStoneBridge(ctx);
    const [want] = lines(w, 'build.stoneWanted');
    expect(want!.causes).toContain(1);
    expect(want!.actors).toContain(mason.id);
    expect(fordsOf(w).map((f) => f['kind'])).toEqual([STONE_BRIDGE]);
    expect(plansOf(w).some((p) => p['part'] === STONE_BRIDGE)).toBe(true);
  });

  it('a flooded well is foul until a builder cleans it, unordered', () => {
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const ctx = contextFor(w, sim, buildSystem);
    const p = people(w)[0]!;
    const [x, y] = [(p['x'] as number) + 1, p['y'] as number];
    addEntity(w, 'furniture', {
      ...{ kind: 'well', x, y, z: 0, facing: '', quality: 0, maker: 0, owner: 0 },
      ...{ state: 'built', have: 0, line: 0, made: 0 },
    });
    w.tick = Math.ceil(w.tick / TICKS_PER_DAY) * TICKS_PER_DAY;
    foulWellsDaily(ctx);
    expect(foulWells(w)).toHaveLength(0);
    w.map.wet[y * w.map.width + x] = 2;
    foulWellsDaily(ctx);
    foulWellsDaily(ctx);
    expect(foulWells(w)).toHaveLength(1);
    expect(foulWellAt(w, x, y)).toBeDefined();
    w.map.wet[y * w.map.width + x] = 0;
    for (const q of people(w)) Object.assign(q, { job: '', path: [] });
    const cleaner = people(w).find((q) => takeUpWellCleaning(ctx, q))!;
    expect(cleaner).toBeDefined();
    const took = lines(w, 'work.tookUpWell')[0]!;
    expect(took.causes).toContain(foulWells(w)[0]!['line']);
    for (let m = 0; m < 300 && foulWells(w).length; m += 1) {
      cleaningWell(ctx, cleaner);
      const path = cleaner['path'] as number[];
      if (path.length) {
        const last = path.at(-1)!;
        const n = w.map.width * w.map.height;
        Object.assign(cleaner, {
          x: (last % n) % w.map.width,
          y: Math.floor((last % n) / w.map.width),
          path: [],
        });
      }
    }
    expect(foulWells(w)).toHaveLength(0);
    expect(lines(w, 'build.wellCleaned')[0]!.causes).toContain(took.id);
  });

  it('a great flood may leave a find on the silt, found citing the flood', () => {
    const w = createWorld(sim, 'smoke');
    const ctx = contextFor(w, sim, buildSystem);
    const silt = corridorOf(game, w.map).tiles.find((i) => !w.map.water[i] && !w.map.built[i])!;
    w.map.silt[silt] = 3;
    const weather = (w.systems['weather'] ??= {});
    weather['peakTiles'] = game.seasons.living.finds.tiles - 1;
    for (let k = 0; k < 20; k += 1) rollFind(ctx, 7);
    expect(ctx.state['findDue']).toBeFalsy();
    weather['peakTiles'] = game.seasons.living.finds.tiles;
    for (let k = 0; k < 40 && !ctx.state['findDue']; k += 1) rollFind(ctx, 7);
    expect(ctx.state['findDue']).toBe(7);
    weather['flooding'] = 1;
    layFind(ctx);
    expect(w.map.places.some((p) => p.kind === game.seasons.living.finds.kind)).toBe(false);
    weather['flooding'] = 0;
    layFind(ctx);
    const find = w.map.places.find((p) => p.kind === game.seasons.living.finds.kind)!;
    expect(find.cause).toBe(7);
    w.map.known[find.y * w.map.width + find.x] = 1;
    w.tick = Math.ceil(w.tick / 10) * 10;
    spotPlaces(contextFor(w, sim, buildSystem));
    const found = lines(w, 'land.found').at(-1)!;
    expect(found.causes).toContain(7);
    expect(game.seasons.living.finds.list).toContain(found.data['what']);
  });
});
