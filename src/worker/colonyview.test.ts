// The colony's mood page (P6.6): what moves the mood by nothing once rounded is not one of its causes
// ("−0 Sick or hurt", the Phase 8U review's finding 8).
import { expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { createSim, createWorld, needOf } from '../engine/index.ts';
import { moodView } from './colonyview.ts';

it('names a cause of the mood only while it moves it by a point or more', () => {
  const w = createWorld(createSim(content), 'ledger');
  const food = content.life.needs.find((n) => n.id === 'food')!;
  const [one] = w.entities['person']!;
  const named = (value: number) => {
    Object.assign(needOf(w, one!.id, 'food')!, { value, low: 1 });
    return moodView(w).causes.filter((c) => c.name === food.lowWord);
  };
  expect(named(0)).toHaveLength(1);
  expect(Math.abs(named(0)[0]!.by)).toBeGreaterThan(0);
  expect(named(food.low - 100)).toEqual([]); // 1% under its line, one person of five
});
