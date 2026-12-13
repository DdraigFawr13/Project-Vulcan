// 6F Slice 3 part 2 (spec form q3): a frozen river walks as ground, but in the first days of a
// thaw a grown-up stepping onto it from the bank may break through, with a line citing the
// weather, once a day a walker; once those days pass, and on hard ice, it holds.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { TICKS_PER_DAY, type EngineContent } from '../core/index.ts';
import { createSim, createWorld } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { corridorOf } from '../weather/index.ts';
import { rottenIce, thawWatch } from './ice.ts';
import { peopleSystem } from './system.ts';

const sim = createSim(game);
/** Content where every step onto rotten ice breaks it and nobody drowns. */
const crossing = { ...game.seasons.river.crossing, swept: 1, drown: 0 };
const sure: EngineContent = {
  ...game,
  seasons: { ...game.seasons, river: { ...game.seasons.river, crossing } },
};

describe('the frozen river road (6F Slice 3)', () => {
  it('rotten ice breaks in the first days of a thaw, not after', () => {
    const w = createWorld(sim, 'smoke');
    const ctx = { ...contextFor(w, sim, peopleSystem), content: sure };
    const map = w.map;
    const r = corridorOf(game, map).river.find(
      (i) => !map.water[i - 1] && map.water[i] === map.water[i],
    )!;
    const bank = r - 1;
    map.ice[r] = 0x80 | 60;
    const p = (w.entities['person'] ?? []).find((q) => (q['age'] as number) !== 0)!;
    const weather = (w.systems['weather'] ??= {});
    const at = (x: number, y: number) => Object.assign(p, { x, y, z: 0, path: [] });
    const [bx, by] = [bank % map.width, Math.floor(bank / map.width)];
    const day = (d: number, temp: number) => {
      w.tick = d * TICKS_PER_DAY;
      weather['temp'] = temp;
      thawWatch(ctx);
    };
    day(1, -5);
    at(bx + 1, by);
    rottenIce(ctx, p, bx, by);
    expect(w.log.some((l) => l.type === 'people.iceBroke')).toBe(false);
    day(2, 3);
    at(bx + 1, by);
    rottenIce(ctx, p, bx, by);
    const broke = w.log.filter((l) => l.type === 'people.iceBroke');
    expect(broke).toHaveLength(1);
    expect([p['x'], p['y']]).toEqual([bx, by]);
    // Tried once a day: the same walker is not rolled again that day.
    at(bx + 1, by);
    rottenIce(ctx, p, bx, by);
    expect(w.log.filter((l) => l.type === 'people.iceBroke')).toHaveLength(1);
    day(2 + game.seasons.living.ice.days, 3);
    at(bx + 1, by);
    rottenIce(ctx, p, bx, by);
    expect(w.log.filter((l) => l.type === 'people.iceBroke')).toHaveLength(1);
  });
});
