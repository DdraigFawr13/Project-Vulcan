// 6F Slice 6 part 3 (V-295 q3, q4): a cellar wanted with a deep rock face within 16 tiles of the
// green is cut sideways into the face, and keeps as cool as one dug down; a home is cut into the
// rock only for a people who live so, under a land law that allows it (Bend it), and the hill is
// its walls and roof, its warmth the even warmth below ground. Real sim steps; anvil/1 has a deep
// face 8 tiles from its green (the mock-up's table).
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { cutStore, depotAt, depotSlot, depotsOf, freeTile, layItem } from '../goods/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  cutsOf,
  faceRoom,
  greenOf,
  housesOf,
  itemsOf,
  roomAt,
  step,
  whyOf,
  withoutAccidents,
} from '../index.ts';
import { shaftsOf } from '../mine/index.ts';
import { feltAt } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { buildSystem, cutsHome, leaveStalledCuts, planRockHome } from '../build/index.ts';
import { floorsOf, placeOf } from '../keep/index.ts';

const content = withoutAccidents({
  ...game,
  flock: { ...game.flock, tame: { ...game.flock.tame, species: [] } },
  work: { ...game.work, cook: { ...game.work.cook, perPerson: 0 } },
  items: game.items.map((i) => (i.id === 'turnips' ? { ...i, spoilPerMonth: 0.9 } : i)),
});
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;

function until(w: World, type: string, days: number): number {
  for (let d = 0; d < days; d += 1) {
    const hit = step(w, sim, DAY).find((e) => e.type === type);
    if (hit) return hit.id;
  }
  return 0;
}

/** anvil/1 with every tile known, stepped an hour (the land law set by custom). */
function valley(): World {
  const w = createWorld(sim, 'anvil/1');
  w.map.known.fill(1);
  step(w, sim, 60);
  return w;
}

/** A built larder by the green with 240 turnips inside. */
function larder(w: World): void {
  const g = greenOf(w);
  for (let r = 3; r < 20; r += 1)
    for (let dy = -r; dy <= r; dy += 1) {
      const [x, y] = [g.x - r, g.y + dy];
      const all = [0, 1, 2, 3, 4].every((i) =>
        [0, 1, 2, 3].every((j) => freeTile(w, content, x + i, y + j)),
      );
      if (!all) continue;
      addEntity(w, 'depot', {
        ...{ store: 'larder', x, y, z: 0, w: 5, h: 4, state: 'built', line: 1, built: 1 },
        builtTick: 1,
      });
      for (const [dx, dy2] of [1, 2, 3].flatMap((i) => [1, 2].map((j) => [i, j] as const)))
        layItem(w, { kind: 'turnips', count: 40, x: x + dx, y: y + dy2, z: 0, made: 1 });
      return;
    }
  throw new Error('no ground for the larder');
}

const setLand = (w: World, setting: string) =>
  Object.assign(
    (w.entities['law'] ?? []).find((r) => r['law'] === 'land')!,
    { setting },
  );

describe('rooms cut into the rock', () => {
  it('cuts the wanted cellar sideways into a near face, as cool as one dug down', () => {
    const w = valley();
    // The larder's own size finds no room in its rock; the next size does.
    expect(faceRoom(w, content, greenOf(w), 16, [5, 4])).toBeUndefined();
    expect(faceRoom(w, content, greenOf(w), 16, [4, 4])).toBeDefined();
    larder(w);
    const planned = until(w, 'keep.cellarPlanned', 60);
    expect(planned).toBeGreaterThan(0);
    const line = allLines(w).find((e) => e.id === planned)!;
    expect(String(line.data['where'])).toMatch(/^in the rock face \d+ tiles .+ of the green/);
    // No stair is sunk: the cut is the plan.
    expect(shaftsOf(w).some((s) => s['metal'] === 'cellar')).toBe(false);
    const cut = cutsOf(w).find((c) => c['for'] === 'store')!;
    expect(cut['line']).toBe(planned);
    const dug = until(w, 'keep.rockStoreDug', 60);
    expect(dug).toBeGreaterThan(0);
    expect(whyOf(w, dug).map((c) => c.event.type)).toContain('keep.cellarPlanned');
    const inside = ((cut['w'] as number) - 2) * ((cut['h'] as number) - 2);
    expect(allLines(w).filter((e) => e.type === 'mine.cut').length).toBe(inside + 1);
    const store = depotsOf(w).find((d) => d['store'] === 'cellar')!;
    expect([store['z'], store['x'], store['y'], cutStore(w, store)]).toEqual([
      0,
      cut['x'],
      cut['y'],
      true,
    ]);
    // Roots go to it before the larder, and what lies in it keeps as below ground.
    const slot = depotSlot(w, content, 'turnips', 1, greenOf(w))!;
    expect(slot).toBeDefined();
    expect(depotAt(w, slot.x, slot.y, 0)?.id).toBe(store.id);
    const id = layItem(w, { kind: 'turnips', count: 5, ...slot, made: 1 });
    const kept = itemsOf(w).find((i) => i.id === id)!;
    expect(placeOf(w, kept, floorsOf(w, content))).toBe('below');
  }, 90_000);

  it('cuts a home only for a people who live so, under a law that lets the hill be cut', () => {
    const w = valley();
    const ctx = contextFor(w, sim, buildSystem);
    const p = (w.entities['person'] ?? []).find((q) => q['status'] === 'alive')!;
    p['culture'] = 'dvergar';
    for (const s of ['leave', 'gentle']) {
      setLand(w, s);
      expect(cutsHome(ctx, p)).toBe(false);
    }
    setLand(w, 'bend');
    expect(cutsHome(ctx, p)).toBe(true);
    p['culture'] = 'tylwyth';
    expect(cutsHome(ctx, p)).toBe(false);
    p['culture'] = 'dvergar';
    const size = content.buildings.house.sizes[0]!;
    expect(planRockHome(ctx, greenOf(w), [p.id], size, [], 'their')).toBe('planned');
    const h = housesOf(w).find((r) => r['roof'] === 'rock')!;
    expect([h['state'], h['owner']]).toEqual(['plan', p.id]);
    // Cut out by the miners, then its door hung: a house like any other, the rock round it.
    for (let d = 0; d < 40 && h['state'] !== 'built'; d += 1) step(w, sim, DAY);
    expect(h['state']).toBe('built');
    const [x, y] = [(h['x'] as number) + 1, (h['y'] as number) + 1];
    expect(roomAt(w, content, x, y)).toBeDefined();
    // The even warmth below ground, whatever the weather.
    w.systems['weather']!['temp'] = -10;
    const i = y * w.map.width + x;
    expect(feltAt(w, content, i)).toBeGreaterThanOrEqual(content.life.warmth.below);
  }, 90_000);

  it('leaves a home nobody cuts into, and the household builds a house instead', () => {
    const w = valley();
    const ctx = contextFor(w, sim, buildSystem);
    const p = (w.entities['person'] ?? []).find((q) => q['status'] === 'alive')!;
    Object.assign(p, { culture: 'dvergar' });
    setLand(w, 'bend');
    const size = content.buildings.house.sizes[0]!;
    expect(planRockHome(ctx, greenOf(w), [p.id], size, [], 'their')).toBe('planned');
    const cut = cutsOf(w).find((c) => c['for'] === 'home')!;
    const days = content.buildings.roofs.rock.stall;
    cut['last'] = w.tick - days * DAY + 1;
    leaveStalledCuts(ctx);
    expect(cut['state']).toBe('plan');
    cut['last'] = w.tick - days * DAY;
    leaveStalledCuts(ctx);
    expect(cut['state']).toBe('sent');
    expect(housesOf(w).find((h) => h.id === cut['of'])!['state']).toBe('sent');
    expect(allLines(w).filter((e) => e.type === 'build.cutLeft')).toHaveLength(1);
    expect(cutsHome(ctx, p)).toBe(false);
  });
});
