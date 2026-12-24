// 6E Slice 1 part B (V-253): a gambler on the path stakes their own things at the dice and, with
// nothing left, owes the winner, who holds it against them.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  innSystem,
  type EngineContent,
  type EntityRow,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { play } from './dice.ts';
import { moveItem } from '../entity/index.ts';

const loses: EngineContent = {
  ...content,
  tavern: { ...content.tavern, dice: { ...content.tavern.dice, win: 0 } },
};

describe('dice', () => {
  it('a gambler staking goods loses one to the winner, then owes', () => {
    const sim = createSim(loses);
    const w = createWorld(sim, 'anvil');
    w.entities['memory'] = [];
    const ctx = contextFor(w, sim, innSystem);
    const [a, b] = (w.entities['person'] ?? []) as [EntityRow, EntityRow];
    addEntity(w, 'path', {
      ...{ person: a.id, path: 'gambler', stage: 1, since: 0, line: 0, opened: 0, how: 'history' },
      ...{ fed: 0, feedLine: 0, known: 0, seen: 0, rich: 0, ended: 0, end: '', about: 0 },
    });
    for (const i of w.entities['item'] ?? []) if (i['holder'] === a.id) moveItem(i, { holder: 0 });
    const stash = addEntity(w, 'item', {
      ...{ kind: 'bread', count: 2, quality: 'plain', x: -1, y: -1, z: 0, holder: a.id },
      ...{ owner: a.id, state: 'hid', wear: 0, made: 0, trail: '', worked: 0, worn: 0, rot: 0 },
      steel: 0,
      wet: 0,
    });
    play(ctx, a, b);
    const item = w.entities['item']!.find((i) => i.id === stash)!;
    expect(item['holder']).toBe(b.id);
    expect([item['state'], item['x'], item['y']]).toEqual(['hid', b['x'], b['y']]);
    const [first] = allLines(w).filter((e) => e.type === 'tavern.dice');
    expect(first?.actors).toEqual([b.id, a.id]);
    expect(String(first?.data['stake'])).toMatch(/took/);
    play(ctx, a, b);
    const owed = w.entities['memory']!.find((m) => m['memory'] === 'owed-dice');
    expect(owed?.['person']).toBe(b.id);
    expect(owed?.['about']).toBe(a.id);
  });

  it('never throws against a child', () => {
    const sim = createSim(loses);
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, innSystem);
    const [a, b] = (w.entities['person'] ?? []) as [EntityRow, EntityRow];
    b['born'] = w.tick;
    play(ctx, a, b);
    expect(allLines(w).filter((e) => e.type === 'tavern.dice')).toEqual([]);
  });
});
