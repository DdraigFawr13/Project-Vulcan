// The dress rule (V-413): no two people share dress, hair style and hair colour while there are
// colours left, and nobody's dress changes as others come, age, die or leave.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import type { EntityRow } from '../engine/index.ts';
import { createSim, createWorld } from '../engine/index.ts';
import { dressesOf } from './dress.ts';
import { peopleOf } from './people.ts';

/** A crowd with the few hair styles and colours of one people, the way a big village has them. */
const crowd = (n: number): EntityRow[] =>
  Array.from({ length: n }, (_, i) => ({
    ...{ id: 3 + i * 4, status: 'alive' },
    ...{ hair: ['short', 'long', 'braid', ''][i % 4]!, hairColour: ['#2a2420', '#5a3d28'][i % 2]! },
  }));
const keyOf = (p: EntityRow, dress: string) => [dress, p['hair'], p['hairColour']].join();

describe('the dress rule', () => {
  it('leaves no two of a crowd of 40 alike, though their own picks would', () => {
    const people = crowd(40);
    const dresses = dressesOf(people);
    expect(new Set(people.map((p) => keyOf(p, dresses.get(p.id)!))).size).toBe(40);
    const alone = people.map((p) => keyOf(p, dressesOf([p]).get(p.id)!));
    expect(new Set(alone).size).toBeLessThan(40);
  });

  it('keeps everyone in the dress they came in, whoever comes after', () => {
    const people = crowd(60);
    const last = dressesOf(people);
    for (const n of [1, 7, 41])
      for (const [id, dress] of dressesOf(people.slice(0, n))) expect(last.get(id)).toBe(dress);
  });

  it('still counts those who have gone, whom the page no longer lists', () => {
    const w = createWorld(createSim(content), 'dress');
    const people = w.entities['person']!;
    for (const p of people) [p['hair'], p['hairColour']] = ['short', '#2a2420'];
    const was = new Map(peopleOf(w).map((p) => [p.id, p.look.dress]));
    expect(new Set(was.values()).size).toBe(people.length);
    people[0]!['status'] = 'gone';
    const now = peopleOf(w);
    expect(now.length).toBe(people.length - 1);
    for (const p of now) expect(p.look.dress).toBe(was.get(p.id));
  });
});
