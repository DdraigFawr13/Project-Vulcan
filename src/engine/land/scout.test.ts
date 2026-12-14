// 6W Slice 4 (V-205): the colony works only land it knows. When the known wood in reach runs out a
// scout goes out unordered, comes home and tells of a wood, the fellers work it, and every line
// traces back to the Wood stock level; no work is ever chosen on unknown ground.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { stockOf, storeOf } from '../goods/index.ts';
import { withoutAccidents } from '../health/index.ts';
import { allLines, createSim, createWorld, step, submitCommand } from '../index.ts';
import { raiseChunk } from '../map/index.ts';

const sim = createSim(content);
const calmContent = withoutAccidents(content);
const calm = createSim(calmContent);
const stepWorld = step;
const HOUR = 60;
const DAY = 1440;
type World = ReturnType<typeof createWorld>;

const cheb = (ax: number, ay: number, bx: number, by: number) =>
  Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const storeAt = (w: World): [number, number] => {
  const s = storeOf(w)[0]!;
  return [s['x'] as number, s['y'] as number];
};
const kindAt = (w: World, i: number) =>
  w.map.features[i] ? content.features[w.map.features[i]! - 1]!.kind : '';

/** A colony whose near wood is gone (every tree and log within felling reach of the store cut
 * away) and who wants plenty of it: what it has and knows of is under the stock level. `known`
 * widens the land known round the store; `after` minutes pass first. */
function woodless(seed: string, { known = 0, after = 0, run = sim } = {}): World {
  const w = createWorld(run, seed);
  if (after) step(w, run, after);
  const [ox, oy] = storeAt(w);
  for (let i = 0; i < w.map.known.length; i += 1)
    if (cheb(i % w.map.width, Math.floor(i / w.map.width), ox, oy) <= known) w.map.known[i] = 1;
  const reach = content.work.fell.reach;
  for (let i = 0; i < w.map.features.length; i += 1) {
    const [x, y] = [i % w.map.width, Math.floor(i / w.map.width)];
    if (cheb(x, y, ox, oy) > reach || !['tree', 'log'].includes(kindAt(w, i))) continue;
    // Raised as felling raises it, so the ways are found again over the cleared ground.
    w.map.features[i] = 0;
    raiseChunk(w.map, x, y);
  }
  submitCommand(w, { tick: w.tick + 1, kind: 'setStock', data: { good: 'logs', level: 'plenty' } });
  return w;
}

describe('scouting', () => {
  // anvil first: the prototype's scouts there set out for a spot they never reached.
  for (const seed of ['anvil', 'ledger-1']) {
    it(`sends a scout when the known wood runs out, who comes home with a wood the fellers work, on ${seed}`, () => {
      const w = woodless(seed);
      const [ox, oy] = storeAt(w);
      // Where the trip set out for, and how near the scout came to it.
      let [target, nearest] = [undefined as { x: number; y: number } | undefined, Infinity];
      let told: ReturnType<typeof allLines>[number] | undefined;
      for (let t = 0; t < 12 * DAY && !told;) {
        // Minute by minute while a trip is under way, to see them reach the spot.
        const by = w.map.finds.at(-1)?.count === -1 ? 1 : 5;
        step(w, sim, by);
        t += by;
        const trip = w.map.finds.at(-1);
        if (trip?.count === -1 && !target) target = { x: trip.x, y: trip.y };
        for (const p of w.entities['person'] ?? [])
          if (p['job'] === 'scout' && p['task'] === 'out' && target)
            nearest = Math.min(
              nearest,
              cheb(p['x'] as number, p['y'] as number, target.x, target.y),
            );
        if (trip && trip.count >= 0) told = allLines(w).find((e) => e.type === 'land.toldOf');
      }
      expect(told).toBeDefined();
      // The trip set out for the wood the stock level wants, unordered, and came home.
      const out = allLines(w).find((e) => e.id === told!.causes[0])!;
      expect(out.type).toBe('work.tookUpScouting');
      expect(out.data['good']).toBe('wood');
      const level = allLines(w).find((e) => e.id === stockOf(w, 'logs')!['line'])!;
      expect(out.causes).toContain(level.id);
      expect(allLines(w).find((e) => e.id === level.causes[0])!.type).toBe('command.applied');
      expect(told!.tick - out.tick).toBeLessThan(2 * content.work.scout.leg * DAY);
      // They reached the spot they made for; the find lies past the felling reach.
      expect(nearest).toBeLessThanOrEqual(1);
      // A trip for a good makes past the work reach, where news can lie, however bare the land
      // inside it is.
      expect(cheb(target!.x, target!.y, ox, oy)).toBeGreaterThan(content.work.scout.reach);
      // The scout's own find: a prospector's trip may have set out since (6D: moved by the moot).
      const find = w.map.finds.find((f) => f.line === told!.id)!;
      expect(find.count).toBeGreaterThanOrEqual(content.terrain.generator.known.least);
      expect(cheb(find.x, find.y, ox, oy)).toBeGreaterThan(content.work.fell.reach);
      // Fellers take up the found wood within days.
      let worked = false;
      for (let h = 0; h < 6 * 24 && !worked; h += 1) {
        step(w, sim, HOUR);
        worked = (w.entities['person'] ?? []).some((p) => {
          const t = p['target'] as number;
          if (p['job'] !== 'fell' || t < 0) return false;
          return cheb(t % w.map.width, Math.floor(t / w.map.width), find.x, find.y) <= 12;
        });
      }
      expect(worked).toBe(true);
    });
  }

  it('with no unseen land left within reach of a trip, a scout makes for the nearest known wood', () => {
    // 6U balance (Crow 1 sat at logs 0 beside 1,343 known trees): all land out to `far` seen.
    const w = woodless('anvil', { known: content.work.scout.far + 10 });
    const [ox, oy] = storeAt(w);
    let told: ReturnType<typeof allLines>[number] | undefined;
    for (let t = 0; t < 6 * DAY && !told; t += HOUR) {
      step(w, sim, HOUR);
      told = allLines(w).find((e) => e.type === 'land.toldOf' || e.type === 'land.noWord');
    }
    expect(told?.type).toBe('land.toldOf');
    const find = w.map.finds.find((f) => f.line === told!.id)!;
    expect(find.good).toBe('logs');
    expect(cheb(find.x, find.y, ox, oy)).toBeGreaterThan(content.work.fell.reach);
  });

  it('never chooses work on ground nobody has seen', () => {
    // Only a few tiles round the green are known: everything chosen must lie on known ground.
    const w = createWorld(sim, 'tallow');
    const [sx, sy] = [w.map.startX, w.map.startY];
    w.map.known.fill(0);
    for (let i = 0; i < w.map.known.length; i += 1)
      if (cheb(i % w.map.width, Math.floor(i / w.map.width), sx, sy) <= 8) w.map.known[i] = 1;
    const before = new Set((w.entities['plan'] ?? []).map((r) => r.id));
    let [checked, unknown] = [0, 0];
    for (let t = 0; t < 4 * DAY; t += 10) {
      step(w, sim, 10);
      for (const p of w.entities['person'] ?? []) {
        const target = p['target'] as number;
        if (!['fell', 'quarry', 'forage', 'fish'].includes(p['job'] as string) || target < 0)
          continue;
        checked += 1;
        if (w.map.known[target] !== 1) unknown += 1;
      }
      for (const plan of w.entities['plan'] ?? []) {
        if (before.has(plan.id)) continue;
        const i = (plan['y'] as number) * w.map.width + (plan['x'] as number);
        checked += 1;
        if (w.map.known[i] !== 1) unknown += 1;
      }
    }
    expect(checked).toBeGreaterThan(100);
    expect(unknown).toBe(0);
  });
});

// 6W Slice 5 (V-206): a far trip packs, camps and comes home; a late scout is looked for.
describe('trips', () => {
  const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
  const packOf = (w: World, id: number) =>
    (w.entities['item'] ?? []).filter((i) => i['owner'] === id && i['state'] === 'pack');

  it('a trip not back by bedtime packs a bedroll and food, camps on it and comes home', () => {
    // Known land wide round the store, so the unknown edge is far; the need comes at 15:00.
    // Ledger: anvil sends no scout in 3 days since walking is 70% of full speed (V-270); of 9
    // seeds only ledger holds the whole trip (searched 2026-11-30).
    const w = woodless('ledger', { known: 70, after: 9 * HOUR, run: calm });
    let camped: ReturnType<typeof lines>[number] | undefined;
    let laid = false;
    let ate = false;
    let food = Infinity;
    for (
      let t = 0;
      t < 3 * DAY && !lines(w, 'land.toldOf').concat(lines(w, 'land.noWord')).length;
      t += 1
    ) {
      stepWorld(w, calm, 1);
      const out = lines(w, 'work.tookUpScouting')[0];
      const s = out && (w.entities['person'] ?? []).find((p) => p.id === out.actors[0])!;
      if (!s || s['job'] !== 'scout') continue;
      const packed = packOf(w, s.id).filter((i) => i['kind'] !== 'bedroll');
      const left = packed.reduce((n, i) => n + (i['count'] as number), 0);
      if (left < food && food < Infinity) ate = true;
      food = Math.min(food, left);
      camped ??= lines(w, 'land.camped')[0];
      // Asleep at camp: on their own bedroll, laid where they lie.
      if (camped && s['doing'] === 'sleep')
        laid ||= (w.entities['item'] ?? []).some(
          (i) =>
            i['owner'] === s.id &&
            i['kind'] === 'bedroll' &&
            i['state'] === 'laid' &&
            i['x'] === s['x'] &&
            i['y'] === s['y'],
        );
    }
    const out = lines(w, 'work.tookUpScouting')[0]!;
    expect(out.data['kit']).toMatch(/bedroll and food for \d days/);
    expect(camped).toBeDefined();
    expect(camped!.causes).toContain(out.id);
    expect(laid).toBe(true);
    expect(ate).toBe(true);
    // Home: the trip is told of and the pack put down.
    const home = lines(w, 'land.toldOf').concat(lines(w, 'land.noWord'))[0];
    expect(home?.causes).toContain(out.id);
    stepWorld(w, calm, HOUR);
    expect(packOf(w, out.actors[0]!)).toHaveLength(0);
  });

  it('a scout lost out there is worried for, and a searcher going their way finds them', () => {
    // Every hour on unknown land loses the way, for three days, in any weather.
    const def = content.work.scout;
    const lost = {
      ...def.lost,
      perHour: 4 * def.lost.per,
      days: 3,
      weather: content.weather.map((k) => k.id),
    };
    const fall = { ...def.fall, perHour: 0 };
    const run = createSim({
      ...calmContent,
      work: { ...calmContent.work, scout: { ...def, lost, fall } },
    });
    const w = woodless('anvil', { known: 50, run });
    for (let t = 0; t < 5 * DAY && !lines(w, 'land.foundScout').length; t += 10)
      stepWorld(w, run, 10);
    const [strayed] = lines(w, 'land.lostWay');
    const [late] = lines(w, 'land.late');
    const [search] = lines(w, 'land.searching');
    const [found] = lines(w, 'land.foundScout');
    expect(strayed).toBeDefined();
    const out = allLines(w).find((e) => e.id === strayed!.causes[0])!;
    expect(out.type).toBe('work.tookUpScouting');
    // Each line leads back to the last: lost, a day late and worried for, looked for, found.
    expect(late!.causes).toContain(out.id);
    expect(search!.causes).toContain(late!.id);
    expect(found!.causes).toContain(search!.id);
    expect(found!.actors).toEqual([search!.actors[0], out.actors[0]]);
    expect(found!.data['how']).toMatch(/set off home together/);
    // Both come home; the trip ends with its news.
    for (
      let t = 0;
      t < 2 * DAY && !lines(w, 'land.toldOf').concat(lines(w, 'land.noWord')).length;
      t += 10
    )
      stepWorld(w, run, 10);
    expect(lines(w, 'land.toldOf').concat(lines(w, 'land.noWord'))).toHaveLength(1);
  });
});
