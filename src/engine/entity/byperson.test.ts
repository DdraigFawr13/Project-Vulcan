// The kept lists (speed pass, V-425) read as filtering the table would, whatever happens to it.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { createSim, createWorld } from '../index.ts';
import { addEntity, entityOf, ofKind, ofKinds, ofPerson, removeEntity, rowsBy } from './index.ts';

const world = () => createWorld(createSim(content), 'smoke');

describe('rows by a fixed field', () => {
  it('follows rows added and removed, and a table replaced or changed from outside', () => {
    const w = world();
    const skills = (person: number) => w.entities['skill']!.filter((s) => s['person'] === person);
    const p = w.entities['person']![0]!.id;
    const same = () => expect(ofPerson(w, 'skill', p)).toEqual(skills(p));
    expect(skills(p).length).toBeGreaterThan(1);
    same();
    const row = { person: p, skill: 'test', level: 1, potential: 1, xp: 0, used: 0 };
    const id = addEntity(w, 'skill', row);
    expect(ofPerson(w, 'skill', p).at(-1)!.id).toBe(id);
    same();
    removeEntity(w, 'skill', skills(p)[0]!.id);
    same();
    w.entities['skill'] = w.entities['skill']!.slice(3);
    same();
    w.entities['skill']!.push({ id: w.nextEntityId++, ...row });
    same();
    expect(rowsBy(w, 'skill', 'skill', 'test')).toHaveLength(2);
    expect(ofPerson(w, 'no such table', p)).toEqual([]);
  });

  it('never changes a list it has handed out, so a loop may add and remove as it goes', () => {
    const w = world();
    const p = w.entities['person']![0]!.id;
    const before = ofPerson(w, 'skill', p);
    const ids = before.map((r) => r.id);
    for (const r of before) removeEntity(w, 'skill', r.id);
    addEntity(w, 'skill', { person: p, skill: 'test', level: 1, potential: 1, xp: 0, used: 0 });
    expect(before.map((r) => r.id)).toEqual(ids);
    expect(ofPerson(w, 'skill', p)).toHaveLength(1);
  });

  it('gives several kinds of item in table order', () => {
    const w = world();
    const kinds = [...new Set(w.entities['item']!.map((i) => i['kind'] as string))].reverse();
    expect(kinds.length).toBeGreaterThan(3);
    expect(ofKinds(w, 'item', kinds)).toEqual(w.entities['item']);
    expect(ofKinds(w, 'item', kinds.slice(0, 1))).toEqual(ofKind(w, 'item', kinds[0]!));
    expect(ofKinds(w, 'item', [])).toEqual([]);
    expect(entityOf(w, 'item', ofKinds(w, 'item', kinds)[0]!.id)).toBeDefined();
  });
});

/** Every engine source line, tests left out, as `file: line`. */
function sourceLines(): string[] {
  const root = new URL('../', import.meta.url);
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .flatMap((f) =>
      readFileSync(new URL(f, root), 'utf8')
        .split('\n')
        .map((l) => `${f}: ${l.trim()}`),
    );
}

describe('the fields the lists are kept by', () => {
  const lines = sourceLines();
  const writes = (fields: string) =>
    lines.filter(
      (l) =>
        new RegExp(`\\['(${fields})'\\] (=|\\?\\?=|\\+=) `).test(l) ||
        new RegExp(`Object\\.assign\\((?!\\{).*(?<![(\\w])(${fields})(: |,| \\})`).test(l),
    );

  it('are never written on a row already added', () => {
    // Rows of tables nobody asks by kind: a town path's, a fire's, the weather's, a lamp's and a
    // flock's animal grown up; and the story table replaced by a shorter one.
    const others = [
      'townpath/system',
      'crafts/tend',
      'weather/weather',
      'lamp/light',
      'flock/daily',
    ];
    const found = writes('person|story|kind|house|skill');
    expect(found.filter((l) => !others.some((f) => l.startsWith(`${f}.ts: `)))).toEqual([
      expect.stringMatching(/^tales\/tell\.ts: world\.entities\['story'\] = /),
    ]);
  });

  it("change hands only through moveItem, and a plan's state only through setPlan", () => {
    // Beds, houses and relics have owners and holders too: these write theirs, never an item's.
    const held = writes('holder|owner').filter(
      (l) => !/ (if \(.*\) )?(bed|h|main|old|owned)\[/.test(l),
    );
    expect(held.map((l) => l.split(':')[0])).toEqual([
      'cunning/relic.ts',
      'cunning/relicost.ts',
      'purpose/promise.ts',
    ]);
    const plans = lines.filter((l) =>
      /\bplan\['state'\] = |Object\.assign\(plan, \{.*state/.test(l),
    );
    expect(plans).toEqual([]);
  });
});
