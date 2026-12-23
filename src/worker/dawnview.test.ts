import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { alive, createSim, createWorld, haveOf, step, TICKS_PER_DAY } from '../engine/index.ts';
import { dawnView } from './dawnview.ts';

// Yesterday's page (8U Slice 5): its date with the year, and the store as it stands now.
describe('the Yesterday page', () => {
  it('is dated the day before, counts the store now, and says why only when it is empty', () => {
    const sim = createSim(content);
    const world = createWorld(sim, 'smoke/2');
    expect(dawnView(world)).toBeUndefined();
    step(world, sim, TICKS_PER_DAY);
    const y = dawnView(world)!;
    expect([y.day, y.month, y.year]).toEqual([1, 'Thawmonth', 1]);
    expect(y.food).toBe(haveOf(world, content, 'food'));
    expect(y.days).toBe(Math.floor(y.food / (content.strangers.draw.eat * alive(world).length)));
    expect(y.food).toBeGreaterThan(0);
    expect(y.why).toBeUndefined();

    // With the last of it eaten, "why?" goes to the line that ate it; a new year is dated by the old.
    const bare = structuredClone(world);
    bare.entities['item'] = [];
    bare.systems['goods'] = { ...bare.systems['goods'], foodGone: 77 };
    expect(dawnView(bare)).toMatchObject({ food: 0, days: 0, why: 77 });
    const { daysPerMonth, monthsPerYear } = content.calendar;
    bare.tick = daysPerMonth * monthsPerYear * TICKS_PER_DAY;
    bare.systems['people']!['yesterdayOn'] = daysPerMonth * monthsPerYear;
    expect(dawnView(bare)).toMatchObject({ day: daysPerMonth, year: 1 });
  });
});
