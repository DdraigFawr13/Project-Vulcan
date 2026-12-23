// Asleep on the map (blind playtest 2026-12-22, desktop F5): a sleeper's walker says so, and what
// they lie in, only once they have got there; the hurt stay `down`, and the waking lie nowhere.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { createSim, createWorld, step, withoutAccidents } from '../engine/index.ts';
import { walkersOf } from './people.ts';
import { withLying } from './places.ts';

const sim = createSim(withoutAccidents(content));

describe('sleepers on the map', () => {
  it('lie asleep in the bed, bedroll or bare ground on their tile, once they are there', () => {
    const w = createWorld(sim, 'smoke');
    const see = (id: number) => withLying(w, walkersOf(w)).find((x) => x.id === id)!;
    const people = w.entities['person']!;
    expect(people.map((p) => see(p.id).lying)).toEqual(people.map(() => undefined));
    // The first night, everyone on the bedroll they came with.
    const abed = () => people.filter((p) => see(p.id).lying === 'asleep');
    for (let k = 0; k < 24 && abed().length < people.length; k += 1) step(w, sim, 60);
    expect(abed()).toHaveLength(people.length);
    const p = people[0]!;
    expect(see(p.id).bed).toBe('v');

    const roll = w.entities['item']!.find((i) => i['owner'] === p.id && i['state'] === 'laid')!;
    roll['state'] = 'held';
    expect(see(p.id)).toMatchObject({ lying: 'asleep' });
    expect(see(p.id).bed).toBeUndefined();
    const bed = { kind: 'bed', state: 'built', x: p['x'], y: p['y'], z: p['z'], owner: p.id };
    w.entities['furniture'] = [{ id: 999_999, ...bed, facing: 'h' }] as never;
    expect(see(p.id).bed).toBe('h');

    p['path'] = [1];
    expect(see(p.id).lying).toBeUndefined();
    p['path'] = [];
    w.entities['body'] = [{ id: 999_998, person: p.id, down: 1 }] as never;
    expect(see(p.id).lying).toBe('down');
  });
});
