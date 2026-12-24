// The band's order and who needs the player (8U Slice 3), at 5, 18 and 60 people: who needs you,
// then today's news, pins, the news before today, and whoever has lived here longest.
import { describe, expect, it } from 'vitest';
import { content as game } from '../content/index.ts';
import {
  createSim,
  createWorld,
  needOf,
  step,
  submitCommand,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  withoutAccidents,
  type SimEvent,
  type WorldState,
} from '../engine/index.ts';
import { bandFeed } from './bandview.ts';
import { walkersOf } from './people.ts';

const calm = withoutAccidents(game);

/** The band of five and as many copies of them as make `count`, each come a tick after the last;
 * on day 3, with a ledger of the test's own. */
function village(count: number) {
  const world = createWorld(createSim(calm), 'ledger');
  const five = world.entities['person']!;
  world.entities['person'] = Array.from({ length: count }, (_, i) => ({
    ...five[i % five.length]!,
    id: i < five.length ? five[i]!.id : 5000 + i,
    arrived: i + 1,
  }));
  world.tick = 3 * TICKS_PER_DAY + 600;
  world.log = [];
  return { world, ids: world.entities['person'].map((p) => p.id) };
}
const line = (tick: number, ...actors: number[]) => ({ tick, actors }) as unknown as SimEvent;
const all = () => true;
const none = new Set<number>();

describe('the order of the band', () => {
  it.each([5, 18, 60])('of %i: need, today, pins, older news, then longest here', (count) => {
    const { world, ids } = village(count);
    const [a, b, c, d, e] = ids.slice(-5) as [number, number, number, number, number];
    world.log = [line(world.tick - 2 * TICKS_PER_DAY, d), line(world.tick - 5, c)];
    const band = bandFeed();
    band.pin([b, a]);
    const order = band.next(world, new Set([e]), all)!;
    expect(order.slice(0, 5)).toEqual([e, c, b, a, d]);
    expect(order.slice(5)).toEqual(ids.slice(0, -5));
    expect(band.next(world, new Set([e]), all)).toBeUndefined(); // sent once
  });

  it('leaves out lines that are not notable, and puts the dead last', () => {
    const { world, ids } = village(18);
    world.log = [line(world.tick - 5, ids[9]!)];
    world.entities['person']![0]!['status'] = 'dead';
    const order = bandFeed().next(world, none, () => false)!;
    expect(order).toEqual([...ids.slice(1), ids[0]]);
  });

  it('holds places for an hour, but not against need, a pin or someone leaving', () => {
    const { world, ids } = village(18);
    const band = bandFeed();
    band.next(world, none, all);
    world.tick += TICKS_PER_HOUR / 2;
    world.log = [line(world.tick, ids[7]!)];
    expect(band.next(world, none, all)).toBeUndefined();
    expect(band.next(world, new Set([ids[9]!]), all)![0]).toBe(ids[9]);
    band.pin([ids[11]!]);
    expect(band.next(world, new Set([ids[9]!]), all)!.slice(0, 3)).toEqual([
      ids[9],
      ids[7],
      ids[11],
    ]);
    world.entities['person'] = world.entities['person']!.filter((p) => p.id !== ids[7]);
    expect(band.next(world, new Set([ids[9]!]), all)).toHaveLength(17);
    const later = bandFeed();
    later.next(world, none, all);
    world.log = [line(world.tick, ids[8]!)];
    world.tick += TICKS_PER_HOUR;
    expect(later.next(world, none, all)![0]).toBe(ids[8]);
  });

  it('forgets the last world and its pins', () => {
    const { world, ids } = village(5);
    const band = bandFeed();
    band.pin([ids[4]!]);
    expect(band.next(world, none, all)![0]).toBe(ids[4]);
    band.reset();
    expect(band.next(world, none, all)).toEqual(ids);
  });
});

describe('who needs the player', () => {
  const flagged = (w: WorldState) =>
    walkersOf(w)
      .filter((x) => x.needsYou)
      .map((x) => [x.id, x.needsYou]);

  it('is exactly the hurt, those whose lasting need has alerted, and the miserable', () => {
    const sim = createSim(calm);
    const w = createWorld(sim, 'ledger');
    const [hurt, hungry, tired, , calmOne] = (w.entities['person'] ?? []).map((p) => p.id);
    expect(flagged(w)).toEqual([]);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'hurt',
      data: { person: hurt!, part: 'left-leg', severity: 'deep' },
    });
    step(w, sim, 2);
    Object.assign(needOf(w, hungry!, 'food')!, { value: 5, low: 1, told: 1 });
    Object.assign(needOf(w, tired!, 'rest')!, { value: 5, low: 1, told: 0 }); // no alert yet
    const hungryWord = calm.life.needs.find((n) => n.id === 'food')!.lowWord;
    expect(flagged(w)).toEqual([
      [hurt, 'Down'],
      [hungry, hungryWord],
    ]);
    // The tag names the need that alerted, not a lower one that has not.
    Object.assign(needOf(w, hungry!, 'rest')!, { value: 1, low: 1, told: 0 });
    expect(walkersOf(w).find((x) => x.id === hungry)!.tag).toEqual({
      word: hungryWord,
      alert: true,
    });
    const mood = w.entities['mood']!.find((m) => m['person'] === calmOne)!;
    const moodNow = () => walkersOf(w).find((x) => x.id === calmOne)!.mood;
    expect(moodNow().worst).toBeUndefined();
    mood['word'] = calm.life.alerts.miserable;
    expect(moodNow().worst).toBe(true); // the band's red thread
    expect(flagged(w)).toContainEqual([calmOne, calm.life.alerts.miserable]);
  });
});
