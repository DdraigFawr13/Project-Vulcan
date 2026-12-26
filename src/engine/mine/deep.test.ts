// P8 Slice 7 part 2 (V-434 q4): with the silver and gold row above None the miners sink the
// colony's deepest mine on down to level 4 and search from its foot, nobody ordering it; with no
// mine to sink from they say so once and wait.
import { expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  withoutAccidents,
} from '../index.ts';
import { shaftsOf } from './index.ts';

const content = withoutAccidents(game);
const sim = createSim(content);

it('sinks the deepest mine on to level 4 for silver and gold, and searches from its foot', () => {
  const w = createWorld(sim, 'tallow');
  const { startX: x, startY: y } = w.map;
  const send = (kind: string, data: Record<string, string | number>) =>
    submitCommand(w, { tick: w.tick + 1, kind, data });
  const told = (type: string) => allLines(w).filter((l) => l.type === type);
  send('setStock', { good: 'silver-gold', level: 'some' });
  step(w, sim, 3 * 1440);
  // No mine yet: said once, and nothing planned.
  expect(told('mine.noMine')).toHaveLength(1);
  expect(shaftsOf(w)).toEqual([]);

  send('sinkShaft', { x, y, z: 0, to: 2 });
  step(w, sim, 1);
  addEntity(w, 'shaft', {
    ...{ x, y, metal: 'salt', to: 2, state: 'spent', depth: 2, sentBack: 0 },
    ...{ line: w.begunEvent, why: '' },
  });
  for (const q of w.entities['person'] ?? [])
    send('setPriority', { person: q.id, job: 'mine', level: 1 });
  const row = () => shaftsOf(w).find((s) => s['to'] === 4);
  for (let h = 0; h < 48 && !row(); h += 1) step(w, sim, 60);
  expect(row()).toMatchObject({ x, y, depth: 2, metal: 'gold' });
  const planned = told('mine.deepened')[0]!;
  expect(planned.causes).toEqual([told('goods.stockSet').at(-1)!.id, w.begunEvent]);
  // It can't be sent back: the mine is there already.
  send('sendBackShaft', { shaft: row()!.id });
  step(w, sim, 2);
  expect(row()!['state']).not.toBe('sent');

  // The salt may be searched for on level 2 meanwhile.
  const search = () => told('mine.searchBegun').find((l) => l.data['level'] === 4);
  for (let h = 0; h < 20 * 24 && !search(); h += 1) step(w, sim, 60);
  expect(w.map.levels[3]).toBeTruthy();
  expect(told('mine.sank').map((l) => l.data['level'])).toEqual([3, 4]);
  expect(['gold', 'silver']).toContain(search()!.data['metal']);
  expect(told('mine.noVein').filter((l) => l.data['metal'] === 'gold')).toEqual([]);
  expect(shaftsOf(w)).toHaveLength(2);
});
