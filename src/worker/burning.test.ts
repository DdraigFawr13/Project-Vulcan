import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { houseCalled, type EntityRow, type WorldState } from '../engine/index.ts';
import { burningHouses, heatAt } from './burning.ts';
import { snowfall } from './views.ts';

const house = (id: number, x: number, over: object = {}): EntityRow =>
  ({
    id,
    x,
    y: 2,
    w: 5,
    h: 4,
    state: 'built',
    built: 1,
    size: 'cottage',
    roof: 't',
    ...over,
  }) as never;
const HOUSES = [house(1, 0), house(2, 10, { roof: '' }), house(3, 20, { owner: 9 })];
const PEOPLE = [{ id: 9, name: 'Vigvald', arrived: 0, status: 'alive' }];
/** A village `age` minutes after lightning took the thatch of house `struck`. */
const village = (struck: EntityRow, age: number): WorldState => {
  const world = {
    tick: 1000 + age,
    entities: { house: HOUSES, person: PEOPLE },
    log: [] as object[],
  };
  const called = houseCalled({ world: world as never, content }, struck);
  world.log = [
    { id: 1, tick: 990, type: 'weather.changed', data: {} },
    { id: 2, tick: 1000, type: 'build.roofBurned', data: { house: called } },
    { id: 3, tick: 1000, type: 'weather.changed', data: {} },
  ];
  return world as never;
};

describe('heatAt', () => {
  it('catches small, grows, holds, sinks and goes out', () => {
    const [start, early, full, held, late] = [0, 10, 25, 49, 70].map(heatAt);
    expect(start).toBeGreaterThan(0);
    expect(start).toBeLessThan(0.2);
    expect(early).toBeGreaterThan(start!);
    expect([full, held]).toEqual([1, 1]);
    expect(late).toBeLessThan(0.5);
    expect([heatAt(-1), heatAt(80), heatAt(5000)]).toEqual([0, 0, 0]);
  });
});

describe('burningHouses', () => {
  it('finds the house a line names, by its owner', () => {
    expect(burningHouses(village(HOUSES[2]!, 30))).toEqual([{ x: 20, y: 2, w: 5, h: 4, heat: 1 }]);
  });
  it('takes the roofless one of two nobody owns', () => {
    expect(burningHouses(village(HOUSES[0]!, 30)).map((b) => b.x)).toEqual([10]);
  });
  it('takes two houses of one name for two strikes', () => {
    const world = village(HOUSES[0]!, 30);
    world.log.push({ ...world.log[1]!, tick: 1010 });
    expect(
      burningHouses(world)
        .map((b) => b.x)
        .sort((a, b) => a - b),
    ).toEqual([0, 10]);
  });
  it('shows each thing of a spreading fire once, hottest at full', () => {
    const at = { y: 2, w: 5, h: 4, ref: 1, ended: '' };
    const rows = [
      { ...at, x: 0, burn: 'thatch', at: 970 },
      { ...at, x: 0, burn: 'timber', at: 999 },
      { ...at, x: 10, burn: 'thatch', at: 970, ended: 'quenched' },
    ];
    const world = { tick: 1000, entities: { burning: rows }, log: [] };
    expect(burningHouses(world as never)).toEqual([{ x: 0, y: 2, w: 5, h: 4, heat: 1 }]);
  });
  it('is out after its time', () => {
    expect(burningHouses(village(HOUSES[2]!, 80))).toEqual([]);
  });
});

describe('snowfall', () => {
  const kind = (id: string) => content.weather.findIndex((w) => w.id === id);
  it('falls just when the weather words say snow or blizzard, thicker in a blizzard', () => {
    for (const def of content.seasons.kinds)
      for (let t = -20; t <= 25; t += 1) {
        const words = (def.words.find((w) => t < w.below) ?? def.words.at(-1)!).words;
        const says = /blizzard/i.test(words) ? 2 : /snow/i.test(words) ? 1 : undefined;
        expect([def.weather, t, snowfall(kind(def.weather), t)]).toEqual([def.weather, t, says]);
      }
  });
});
