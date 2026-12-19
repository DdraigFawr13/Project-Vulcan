// P7 Slice 9 (V-364 q3, q4): a kept old thing's rows on its keeper's sheet and the store's page,
// each from a line with why?; one taken by the Fair Folk keeps a face and a page till home.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { createSim, createWorld } from '../engine/index.ts';
import { addEntity } from '../engine/entity/index.ts';
import { keptOf } from './keptview.ts';
import { peopleOf } from './people.ts';

const world0 = () => {
  const world = createWorld(createSim(content), 'ledger/1');
  world.entities['relic'] = [];
  return world;
};

describe('a kept old thing', () => {
  it('names where it was found, its gift, its cost and who covets it, with why?', () => {
    const world = world0();
    const [p, q] = world.entities['person']!;
    const relic = {
      ...{ kind: 'crown', form: 'torc', holder: p!.id, line: world.begunEvent, source: 'curio' },
      ...{ since: 0, envied: -1, stolen: -1, costs: 2, costLine: world.begunEvent, woke: 0 },
    };
    addEntity(world, 'relic', relic);
    addEntity(world, 'memory', {
      ...{ person: q!.id, memory: content.cunning.relic.envy, until: 99_999_999 },
      ...{ line: world.begunEvent, about: p!.id, since: 0, weight: 4 },
    });
    const [kept] = keptOf(world, p!.id);
    const row = (name: string) => kept!.rows.find((r) => r.name === name);
    expect(kept!.name).toBe('old torc');
    expect(row('Old torc')).toMatchObject({
      text: 'Found out on the land, Day 1 of Thawmonth, year 1',
      why: world.begunEvent,
    });
    expect(row('Its gift')!.text).toBe('Charisma 2 greater (nothing in the valley reads it yet)');
    expect(row('Its cost')).toMatchObject({
      text: 'Envy (someone may come to covet it) and a pull on thieves: struck twice so far',
      why: world.begunEvent,
    });
    expect(row('Coveted by')!.text).toBe(
      `${q!['name'] as string} since Day 1 of Thawmonth, year 1`,
    );
    expect(row('Kept long')!.why).toBeUndefined();
    expect(keptOf(world, 0)).toEqual([]);
  });

  it('shows on the store when nobody keeps it', () => {
    const world = world0();
    addEntity(world, 'relic', {
      ...{ kind: 'ring', form: 'ring', holder: 0, line: world.begunEvent, source: 'deep' },
      ...{ since: 0, envied: -1, stolen: -1, costs: 0, costLine: 0, woke: 0 },
    });
    const [kept] = keptOf(world, 0);
    expect(kept!.rows[0]!.text).toMatch(/^Found in the deepest dark below/);
    expect(kept!.rows.find((r) => r.name === 'Its cost')!.text).toMatch(
      /: not struck yet; nothing stirs while the store holds it$/,
    );
  });
});

describe('one taken by the Fair Folk', () => {
  it('keeps a face with the day taken, the day back and the kin to watch, till home', () => {
    const world = world0();
    const [p] = world.entities['person']!;
    const back = 337 * 1440;
    addEntity(world, 'taken', {
      ...{ person: p!.id, place: 'deep lake', at: 0, back, line: world.begunEvent },
      ...{ path: 0, done: 0 },
    });
    p!['status'] = 'gone';
    const view = peopleOf(world).find((v) => v.id === p!.id);
    expect(view!.taken!.rows[0]).toMatchObject({
      text: 'Taken by the Fair Folk at the deep lake, Day 1 of Thawmonth, year 1: a year and a day, till Day 2 of Thawmonth, year 2',
      why: world.begunEvent,
    });
    expect(view!.taken!.rows[1]!.text).toMatch(/with none, 33 in 100 never do\.$/);
    world.entities['taken']![0]!['done'] = world.begunEvent;
    expect(peopleOf(world).find((v) => v.id === p!.id)).toBeUndefined();
  });
});
