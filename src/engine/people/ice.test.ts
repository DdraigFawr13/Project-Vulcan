// 6F Slice 3 part 2 (spec form q3), fixed by V-313: a frozen river walks as ground, but where its
// ice is thin and melting a grown-up stepping onto it from the bank may break through, with a line
// citing the weather, once a day a walker; thick ice holds through a mild day, and once it has
// broken the colony steps warily on it for a few days.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { TICKS_PER_DAY, type EngineContent } from '../core/index.ts';
import { createSim, createWorld } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { corridorOf } from '../weather/index.ts';
import { rottenIce, thawWatch } from './ice.ts';
import { peopleSystem } from './system.ts';

const sim = createSim(game);
/** Content where every first step onto rotten ice breaks it and nobody drowns. */
const crossing = { ...game.seasons.river.crossing, swept: 1, drown: 0 };
const ice = { ...game.seasons.living.ice, breaks: 1, drown: 0 };
const sure: EngineContent = {
  ...game,
  seasons: {
    ...game.seasons,
    river: { ...game.seasons.river, crossing },
    living: { ...game.seasons.living, ice },
  },
};

/** A smoke world, one grown-up beside a river tile, and a way to set the day and temperature. */
function riverside() {
  const w = createWorld(sim, 'smoke');
  const ctx = { ...contextFor(w, sim, peopleSystem), content: sure };
  const map = w.map;
  const r = corridorOf(game, map).river.find(
    (i) => !map.water[i - 1] && map.water[i] === map.water[i],
  )!;
  const bank = r - 1;
  const grown = (w.entities['person'] ?? []).filter((q) => (q['age'] as number) !== 0);
  const weather = (w.systems['weather'] ??= {});
  const [bx, by] = [bank % map.width, Math.floor(bank / map.width)];
  const day = (d: number, temp: number) => {
    w.tick = d * TICKS_PER_DAY;
    weather['temp'] = temp;
    thawWatch(ctx);
  };
  /** Steps `p` from the bank onto the river tile; how many times the ice has broken so far. */
  const step = (p = grown[0]!) => {
    Object.assign(p, { x: bx + 1, y: by, z: 0, path: [] });
    rottenIce(ctx, p, bx, by);
    return w.log.filter((l) => l.type === 'people.iceBroke').length;
  };
  return { w, map, r, grown, day, step, bank: [bx, by] };
}

describe('the frozen river road (6F Slice 3, V-313)', () => {
  it('thin ice breaks on a melting day, once a day a walker, not on a freezing one', () => {
    const { map, r, grown, day, step, bank } = riverside();
    map.ice[r] = 0x80 | (game.seasons.ice.river + 2);
    day(1, -5);
    expect(step()).toBe(0);
    day(2, 8);
    expect(step()).toBe(1);
    expect([grown[0]!['x'], grown[0]!['y']]).toEqual(bank);
    expect(step()).toBe(1);
  });

  it('thick midwinter ice holds through a mild day after a frosty one', () => {
    const { map, r, day, step } = riverside();
    map.ice[r] = 0x80 | 100;
    for (let d = 1; d < 30; d += 2) {
      day(d, -3);
      expect(step()).toBe(0);
      day(d + 1, 8);
      expect(step()).toBe(0);
    }
  });

  it('once the ice has broken, others step warily on it for a few days', () => {
    const { map, r, grown, day, step } = riverside();
    map.ice[r] = 0x80 | (game.seasons.ice.river + 2);
    day(2, 8);
    expect(step(grown[0])).toBe(1);
    expect(step(grown[1])).toBe(1);
    day(2 + game.seasons.living.ice.days, 8);
    expect(step(grown[1])).toBe(2);
  });
});
