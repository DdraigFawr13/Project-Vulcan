// What is kept beside the world to save time (speed pass, V-425) never changes what happens: a
// town goes on as its own copy does, which starts with nothing kept.
import { deserialize, serialize } from 'node:v8';
import { expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { heldItems, keptApart, ownItems } from '../entity/index.ts';
import { createSim, createWorld, step, type WorldState } from '../index.ts';

it('goes on from any day as a copy with nothing kept does', () => {
  const sim = createSim(content);
  const w = createWorld(sim, 'smoke');
  for (let round = 0; round < 2; round += 1) {
    step(w, sim, 1440);
    const copy = deserialize(serialize(w)) as WorldState;
    step(w, sim, 1440);
    step(copy, createSim(content), 1440);
    // Compared as text: a table by table diff of two whole worlds is slow and unreadable.
    for (const kind of Object.keys(w.entities))
      expect(JSON.stringify(copy.entities[kind]) === JSON.stringify(w.entities[kind]), kind).toBe(
        true,
      );
    expect(JSON.stringify(copy) === JSON.stringify(w)).toBe(true);
    // Every list kept through those days still reads as filtering its table does.
    expect(keptApart(w)).toEqual([]);
    const ids = (field: string, person: number) =>
      w.entities['item']!.filter((i) => i[field] === person).map((i) => i.id);
    for (const p of w.entities['person']!) {
      expect(heldItems(w, p.id).map((i) => i.id)).toEqual(ids('holder', p.id));
      expect(ownItems(w, p.id).map((i) => i.id)).toEqual(ids('owner', p.id));
    }
  }
});
