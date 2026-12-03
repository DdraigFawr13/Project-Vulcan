// 6F Slice 2 part 2 (V-283 q4): the sky is read better with age, farming and years in the valley,
// from half the time up to four in five. A dawn warning of a storm due today (or a misread storm
// sky) cites the spell, the storm that breaks later cites the warning, and the warning stands
// through the storm hour's minute, while it puts reaping a step higher when a field is ripe.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR, yearNow, type WorldState } from '../core/index.ts';
import { createSim, createWorld, peopleSystem } from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { weatherSystem } from '../weather/index.ts';
import { stormHour } from '../weather/sky.ts';
import { jobsInOrder, levelOf } from './priority.ts';
import { readSky, skyOf, stormFirst, warnedNow } from './sky.ts';

const lore = game.seasons.storms.lore;
const sure = {
  ...game,
  seasons: {
    ...game.seasons,
    storms: { ...game.seasons.storms, lore: { ...lore, base: 100, most: 100 } },
  },
};
const sim = createSim(sure);
const lines = (w: WorldState, type: string) => w.log.filter((l) => l.type === type);
const at = (day: number, hour: number) => day * TICKS_PER_DAY + hour * TICKS_PER_HOUR;

describe('weather lore (6F Slice 2 part 2)', () => {
  it('reads from half the time at first to four in five, with age, farming and years here', () => {
    const w = createWorld(createSim(game), 'anvil');
    const p = w.entities['person']![0]!;
    w.entities['skill'] = (w.entities['skill'] ?? []).filter((s) => s['person'] !== p.id);
    p['born'] = yearNow(w, game) - 20;
    expect(skyOf(w, game, p)).toBe(lore.base);
    p['born'] = yearNow(w, game) - 70;
    const older = skyOf(w, game, p);
    expect(older).toBe(lore.base + 5 * lore.decade);
    w.tick += 10 * game.calendar.daysPerMonth * game.calendar.monthsPerYear * TICKS_PER_DAY;
    expect(skyOf(w, game, p)).toBe(lore.most);
  });

  it('warns at dawn of a storm due today, and the storm cites the warning', () => {
    const w = createWorld(sim, 'anvil');
    const weather = w.systems['weather']!;
    const day = Math.floor(w.tick / TICKS_PER_DAY) + 1;
    w.tick = at(day, lore.hour);
    weather['dark'] = 1;
    readSky(contextFor(w, sim, peopleSystem));
    expect(lines(w, 'weather.warning')).toHaveLength(0);
    weather['hailDue'] = 1;
    readSky(contextFor(w, sim, peopleSystem));
    const [warning] = lines(w, 'weather.warning');
    expect(warning!.causes).toEqual([weather['spell']]);
    expect(warnedNow(w, sure)).toBe(true);
    w.tick = at(day, sure.seasons.storms.hour);
    stormHour(contextFor(w, sim, weatherSystem));
    expect(lines(w, 'weather.hail')[0]!.causes).toContain(warning!.id);
    expect(warnedNow(w, sure)).toBe(true);
    w.tick += 1;
    expect(warnedNow(w, sure)).toBe(false);
  });

  it('misreads a storm sky that comes to nothing as often as the reader is wrong', () => {
    const lost = { ...sure.seasons.storms.lore, base: 0, most: 0, decade: 0, level: 0, year: 0 };
    const wrong = {
      ...sure,
      seasons: { ...sure.seasons, storms: { ...sure.seasons.storms, lore: lost } },
    };
    const sim0 = createSim(wrong);
    const w = createWorld(sim0, 'anvil');
    w.tick = at(Math.floor(w.tick / TICKS_PER_DAY) + 1, lore.hour);
    readSky(contextFor(w, sim0, peopleSystem));
    expect(lines(w, 'weather.warning')).toHaveLength(0);
    w.systems['weather']!['dark'] = 1;
    readSky(contextFor(w, sim0, peopleSystem));
    expect(lines(w, 'weather.warning')[0]!.data['what']).toBe('a storm');
  });

  it('puts farming a step higher while warned and a field is ripe', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, peopleSystem);
    const p = w.entities['person']![0]!;
    const jobs = jobsInOrder(w, sure, p);
    expect(stormFirst(ctx, p, jobs)).toEqual(jobs);
    const day = Math.floor(w.tick / TICKS_PER_DAY) + 1;
    w.tick = at(day, lore.hour);
    w.systems['weather']!['galeDue'] = 1;
    readSky(ctx);
    w.entities['field'] = [{ id: 9999, state: 'ripe' }];
    const moved = stormFirst(ctx, p, jobs);
    const farm = sure.work.farm.job;
    const level = levelOf(w, sure, p.id, farm);
    const before = moved.slice(0, moved.indexOf(farm));
    expect(before.every((j) => levelOf(w, sure, p.id, j) < level - 1)).toBe(true);
  });
});
