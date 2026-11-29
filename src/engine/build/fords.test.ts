// 6D Slice 5 part B done-whens (V-255): a ford waded past its line wants stepping stones whose
// line names the strain and the walks; once laid it costs a plain step, not a wade; stones still
// crowded want a bridge citing them, which walks like a road. Thatch beside thatch past its line
// keeps new buildings two tiles apart. Cesspits past their line bring a drain to running water,
// which fouls the water downstream of its mouth. No lever and no order is used.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { costAt } from '../paths/index.ts';
import { allLines, createSim, createWorld, step } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { buildSystem, greenOf, housesOf } from './index.ts';
import { BRIDGE, finishFords, fordsOf, planFords, STONES } from './fords.ts';
import { finishPlan, plansOf } from './plans.ts';
import { placeHouse } from './houses.ts';
import { chooseHouse, rectOf, scoreRect, type Rect } from './site.ts';
import { gapOf } from './streets.ts';
import { checkThatchGap, thatchPairs } from './thatchgap.ts';
import { DRAIN, drainedWater, planDrain } from './drain.ts';
import { furnitureOf } from './furniture.ts';
import { addEntity } from '../entity/index.ts';

type World = ReturnType<typeof createWorld>;
type Sim = ReturnType<typeof createSim>;

/** The smoke valley an hour in, and its known shallow water nearest the green. */
function atTheFord() {
  const sim = createSim(game);
  const w = createWorld(sim, 'smoke');
  step(w, sim, 60);
  const g = greenOf(w);
  const map = w.map;
  let best = -1;
  let far = Infinity;
  for (let i = 0; i < map.width * map.height; i += 1) {
    if (game.terrain.kinds[map.tiles[i]!]?.water !== 'shallow') continue;
    const d = Math.max(Math.abs((i % map.width) - g.x), Math.abs(Math.floor(i / map.width) - g.y));
    if (d < far) [best, far] = [i, d];
  }
  map.known[best] = 1;
  return { sim, w, i: best };
}

/** Wear that reads as `n` walks a day (map wear.ts, `fade` 6). */
const wearFor = (n: number) => n << game.terrain.wear.fade;

/** Every planned part of the open ford built, then the ford finished. */
function layAll(w: World, sim: Sim) {
  const ctx = contextFor(w, sim, buildSystem);
  for (const p of plansOf(w).filter((r) => r['state'] === 'plan')) finishPlan(ctx, p, 0);
  finishFords(ctx);
}

describe('growing pains: fords', () => {
  it('a ford waded past its line brings stepping stones, then a plain step', () => {
    const { sim, w, i } = atTheFord();
    const ctx = contextFor(w, sim, buildSystem);
    expect(costAt(game, w.map, 0, i)).toBe(30);
    w.map.wear[i] = wearFor(9);
    ctx.state['fordDay'] = 0;
    planFords(ctx);
    expect(fordsOf(w)).toHaveLength(0);
    w.map.wear[i] = wearFor(40);
    ctx.state['fordDay'] = 0;
    planFords(ctx);
    const ford = fordsOf(w)[0]!;
    expect(ford['kind']).toBe(STONES);
    expect(ford['tiles']).toEqual([i]);
    const want = allLines(w).find((e) => e.id === ford['line'])!;
    expect(want.type).toBe('build.workWanted');
    expect(want.data['strain']).toBe('the wading at the ford');
    expect(String(want.data['why'])).toContain('about 40 times a day');
    layAll(w, sim);
    expect(ford['state']).toBe('built');
    expect(costAt(game, w.map, 0, i)).toBe(10);
    expect(allLines(w).find((e) => e.id === ford['laid'])!.causes).toContain(ford['line']);
  });

  it('stones still crowded bring a bridge citing them, walked like a road', () => {
    const { sim, w, i } = atTheFord();
    const ctx = contextFor(w, sim, buildSystem);
    w.map.wear[i] = wearFor(40);
    ctx.state['fordDay'] = 0;
    planFords(ctx);
    layAll(w, sim);
    const laid = fordsOf(w)[0]!['laid'] as number;
    w.map.wear[i] = wearFor(70);
    ctx.state['fordDay'] = 0;
    planFords(ctx);
    const bridge = fordsOf(w).find((f) => f['kind'] === BRIDGE)!;
    const want = allLines(w).find((e) => e.id === bridge['line'])!;
    expect(want.causes).toContain(laid);
    expect(want.data['strain']).toBe('the crowd on the stones');
    // The stones stay underfoot until the span is laid.
    expect(costAt(game, w.map, 0, i)).toBe(10);
    layAll(w, sim);
    expect(bridge['state']).toBe('built');
    expect(costAt(game, w.map, 0, i)).toBe(game.terrain.walking.road);
  });
});

describe('growing pains: the thatch gap', () => {
  it('thatch beside thatch past its line keeps new buildings two tiles apart', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const ctx = contextFor(w, sim, buildSystem);
    // Thatched sheds a tile apart in a row: each pair counts.
    const pick = chooseHouse(w, game, greenOf(w), 1)!;
    const at = { ...pick.site };
    for (let k = 0; k < 5; k += 1) {
      const site = { ...at, x: at.x + k * (at.w + 1) };
      const id = placeHouse(ctx, site, pick.size, pick.wall, 1, { why: 'test', owner: 0 });
      const h = housesOf(w).find((r) => r.id === id)!;
      Object.assign(h, { state: 'built', roof: 'thatch', roofLine: allLines(w).at(-1)!.id });
    }
    const pairs = thatchPairs(w).length;
    expect(pairs).toBeGreaterThanOrEqual(4);
    // Open ground a tile from a shed's wall: sited there today unless the gap holds.
    const near = housesOf(w).map(rectOf);
    let beside: Rect | undefined;
    for (const r of near)
      for (let dy = -4; dy <= r.h + 2 && !beside; dy += 1)
        for (let dx = -4; dx <= r.w + 2 && !beside; dx += 1) {
          const c = { x: r.x + dx, y: r.y + dy, w: 2, h: 2 };
          if (Math.min(...near.map((o) => gapOf(c, o))) !== 1) continue;
          if (scoreRect(w, game, c)) beside = c;
        }
    expect(beside).toBeDefined();
    w.tick = Math.ceil(w.tick / 1440) * 1440;
    checkThatchGap(ctx);
    const line = allLines(w).find((e) => e.id === ctx.state['thatchGap'])!;
    expect(line.type).toBe('build.thatchGap');
    expect(String(line.data['why'])).toContain(`${pairs} thatched roofs`);
    expect(scoreRect(w, game, beside!)).toBeUndefined();
  });
});

describe('growing pains: the drain', () => {
  it('cesspits past the line bring a drain to running water; below its mouth the water is foul', () => {
    const sim = createSim(game);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const ctx = contextFor(w, sim, buildSystem);
    const pit = (k: number) =>
      addEntity(w, 'furniture', {
        ...{ kind: 'cesspit', x: 1 + k, y: 1, z: 0, facing: 's', quality: 0, maker: 0, owner: 0 },
        ...{ made: allLines(w).at(-1)!.id, line: 0, state: 'built', have: 0, work: 0, waited: 0 },
      });
    pit(0);
    pit(1);
    ctx.state['drainDay'] = 0;
    planDrain(ctx, greenOf(w));
    expect(furnitureOf(w).some((f) => f['kind'] === DRAIN)).toBe(false);
    pit(2);
    ctx.state['drainDay'] = 0;
    planDrain(ctx, greenOf(w));
    const drain = furnitureOf(w).find((f) => f['kind'] === DRAIN)!;
    const want = allLines(w).find((e) => e.id === drain['line'])!;
    expect(want.data['strain']).toBe('the cesspits filling');
    expect(String(want.data['why'])).toContain('3 cesspits');
    expect(drainedWater(w, game).size).toBe(0);
    drain['state'] = 'built';
    const foul = [...drainedWater(w, game)];
    expect(foul.length).toBeGreaterThan(1);
    // Downstream only: no fouled tile stands higher than the water at the mouth.
    const top = Math.max(...foul.map((i) => w.map.elevation[i]!));
    const mouth = Math.max(
      ...foul
        .filter(
          (i) =>
            Math.max(
              Math.abs((i % w.map.width) - (drain['x'] as number)),
              Math.abs(Math.floor(i / w.map.width) - (drain['y'] as number)),
            ) <= 1,
        )
        .map((i) => w.map.elevation[i]!),
    );
    expect(top).toBe(mouth);
  });
});
