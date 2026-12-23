import { describe, expect, it } from 'vitest';
import type { EntityRow, WorldState } from '../engine/index.ts';
import { tiesView } from './tiesview.ts';

// A person's ties for their page (8U Slice 5): each other person once, family before teaching, and
// every sentence with the line behind it.

const person = (id: number, name: string, sex: string, over: object = {}): EntityRow =>
  ({ id, name, sex, status: 'alive', born: -30, ...over }) as never;
const bond = { id: 90, a: 1, b: 2, state: 'wed', since: 0, line: 501 };
const taught = { id: 91, teacher: 2, learner: 1, skill: 'crafting', from: 2, to: 4, last: 502 };

const world = (): WorldState =>
  ({
    tick: 0,
    entities: {
      person: [
        person(1, 'Hild', 'f', { partner: 2 }),
        person(2, 'Orm', 'm', { partner: 1 }),
        person(3, 'Siga', 'f', { mother: 1, father: 2, born: 2, bornLine: 503 }),
        person(4, 'Asga', 'f'),
        person(5, 'Tor', 'm', { household: 4, fostered: 504 }),
      ],
      bond: [bond],
      taught: [taught],
      apprentice: [
        { id: 92, master: 1, learner: 4, skill: 'crafting', since: 0, line: 505, ended: 0 },
        { id: 93, master: 1, learner: 5, skill: 'crafting', since: 0, line: 506, ended: 9 },
      ],
    },
  }) as never;

const of = (w: WorldState, id: number) =>
  tiesView(
    w,
    w.entities['person']!.find((p) => p.id === id)!,
  );

describe('tiesView', () => {
  it('gives each person once, with a sentence and its line for every tie', () => {
    const ties = of(world(), 1).ties!;
    expect(ties.map((t) => [t.name, t.kind, t.said.map((s) => s.why)])).toEqual([
      ['Orm', 'kin', [501, 502]],
      ['Siga', 'kin', [503]],
      ['Asga', 'taught', [505]],
    ]);
    expect(ties[0]!.said[0]!.text).toMatch(/^Her husband since \w+, year \d+\.$/);
    expect(ties[0]!.said[1]!.text).toBe('Taught her crafting, 2 to 4.');
    expect(ties[1]!.said[0]!.text).toBe('Her daughter, born in year 2.');
    expect(ties[2]!.said[0]!.text).toMatch(/^Her apprentice in crafting since \d+ /);
  });

  it('sees the same ties from the other end', () => {
    const w = world();
    expect(of(w, 3).ties!.map((t) => t.said[0]!.text)).toEqual(['Her mother.', 'Her father.']);
    expect(of(w, 4).ties!.map((t) => [t.name, t.said[0]!.text.split(' since')[0]])).toEqual([
      ['Tor', 'She took him in.'],
      ['Hild', 'Her master in crafting'],
    ]);
    expect(of(w, 5).ties).toMatchObject([{ id: 4, said: [{ text: 'Took him in.', why: 504 }] }]);
  });

  it('knows a couple who came together by the line of their coming', () => {
    const w = world();
    w.entities['bond'] = [];
    for (const p of w.entities['person']!.slice(0, 2)) p['arrived'] = 507;
    expect(of(w, 1).ties![0]!.said[0]).toEqual({ text: 'Her husband.', why: 507 });
    expect(of(w, 2).ties![0]!.said[0]).toEqual({ text: 'His wife.', why: 507 });
  });

  it('counts courting as no tie, and gives none to someone alone', () => {
    const w = world();
    w.entities['bond']![0]!['state'] = '';
    for (const p of w.entities['person']!) p['partner'] = 0;
    w.entities['taught'] = [];
    expect(of(w, 2).ties!.map((t) => t.name)).toEqual(['Siga']);
    w.entities['person']![2]!['bornLine'] = 0;
    expect(of(w, 2)).toEqual({});
  });
});
