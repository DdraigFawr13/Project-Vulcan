// The plans not built yet are kept beside the world (speed pass, V-425) and follow every change.
import { expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { createSim, createWorld } from '../index.ts';
import { openPlans, plansOf, setPlan } from './plans.ts';

it('lists the plans not built as filtering them would, however one changes', () => {
  const w = createWorld(createSim(content), 'smoke');
  const same = () => expect(openPlans(w)).toEqual(plansOf(w).filter((p) => p['state'] !== 'built'));
  const plan = { part: 'floor', x: 1, y: 1, z: 0, have: 0, also: 0, work: -1, line: 1 };
  const ids = [1, 2, 3].map(() => addEntity(w, 'plan', { ...plan, state: 'plan', house: 0 }));
  same();
  setPlan(plansOf(w)[0]!, { state: 'built' });
  same();
  expect(openPlans(w).map((p) => p.id)).toEqual(ids.slice(1));
  setPlan(plansOf(w)[0]!, { state: 'down' });
  same();
  expect(openPlans(w)).toHaveLength(3);
  removeEntity(w, 'plan', ids[1]!);
  same();
});
