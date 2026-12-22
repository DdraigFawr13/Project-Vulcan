// What alerts among needs (8P Slice 1, V-391): hunger under its line is an alert only once it has
// lasted a whole day, or at once while the person is sick; once an episode, folded to one line.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import type { WorldState } from '../core/index.ts';
import { allLines } from '../log/index.ts';
import { createSim, createWorld, step, submitCommand, withoutAccidents } from '../index.ts';
import { needOf } from './index.ts';

// Nobody goes to eat (`seek` 0), so hunger lasts while the test holds it under the line.
const base = withoutAccidents(game);
const content = {
  ...base,
  life: {
    ...base.life,
    needs: base.life.needs.map((n) => (n.id === 'food' ? { ...n, seek: 0 } : n)),
  },
};
const sim = createSim(content);
const HOUR = 60;

/** Hold `who`'s food under its line, hour by hour, for `hours`. */
function starve(w: WorldState, who: number[], hours: number): void {
  for (let h = 0; h < hours; h += 1) {
    for (const id of who) needOf(w, id, 'food')!['value'] = 1000;
    step(w, sim, HOUR);
  }
}

const lasting = (w: WorldState) => allLines(w).filter((e) => e.type === 'need.lasting');

describe('need alerts', () => {
  it('hunger alerts after a whole day under the line, once, at once while sick, folded a day', () => {
    const w = createWorld(sim, 'kiln');
    step(w, sim, 6 * HOUR);
    const [a, b, c] = w.entities['person']!.filter((p) => p['status'] === 'alive');
    submitCommand(w, { tick: w.tick + 1, kind: 'sicken', data: { person: b!.id, ill: 'chill' } });
    starve(w, [a!.id, b!.id], 2);
    // The sick one at once, the well one not yet.
    const sick = lasting(w);
    expect(sick).toHaveLength(1);
    expect(sick[0]!.actors).toEqual([b!.id]);
    expect(sick[0]!.data).toMatchObject({ word: 'Hungry', how: 'while sick or hurt' });
    expect(sim.notable(sick[0]!)).toBe(true);
    starve(w, [a!.id, b!.id, c!.id], 21);
    expect(lasting(w)).toHaveLength(1);
    starve(w, [a!.id, b!.id, c!.id], 4);
    const of = (id: number) => lasting(w).filter((e) => e.actors.includes(id));
    expect(of(a!.id)).toHaveLength(1);
    expect(of(a!.id)[0]!.data).toMatchObject({ how: 'a whole day', fold: 'first' });
    expect(of(a!.id)[0]!.causes).toContain(needOf(w, a!.id, 'food')!['line']);
    expect(sim.notable(of(a!.id)[0]!)).toBe(true);
    // c went under two hours later, the same day: a ledger line, not a second alert.
    starve(w, [a!.id, b!.id, c!.id], 2);
    expect(of(c!.id)).toHaveLength(1);
    expect(sim.notable(of(c!.id)[0]!)).toBe(false);
    // Once an episode: another day under the line tells nobody again.
    starve(w, [a!.id, b!.id, c!.id], 30);
    expect([of(a!.id).length, of(c!.id).length]).toEqual([1, 1]);
  });
});
