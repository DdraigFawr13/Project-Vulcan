// P8 Slice 8 (V-443): beasts that magic drove off at the mine's mouth take nothing at the store.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { addEntity, belowSystem, createSim, createWorld } from '../index.ts';
import { layItem, storeCounts, storeOf } from '../goods/index.ts';
import { contextFor } from '../sim/system.ts';
import { settle } from './feed.ts';

type Row = Parameters<typeof addEntity>[2];

describe('beasts at the store', () => {
  /** Berries gone once three spiders, `off` of them driven off on the way, have fed. */
  const eaten = (off: number): number => {
    const sim = createSim(content);
    const w = createWorld(sim, 'anvil/1');
    const [s] = storeOf(w);
    const at = { x: s!['x'] as number, y: s!['y'] as number, z: 0 };
    layItem(w, { kind: 'berries', count: 50, ...at, made: w.begunEvent });
    const den = addEntity(w, 'den', {
      ...{ ...at, size: 40, beast: 'giant-spider', left: 3, hurt: 0, state: 'home' },
      ...{ line: w.begunEvent, flood: 0 },
    } as Row);
    addEntity(w, 'breach', {
      den,
      ...at,
      met: 1,
      off,
      goal: '',
      state: 'out',
      fought: 0,
      up: 1,
    } as Row);
    const food = () => storeCounts(w, ['berries']).get('berries') ?? 0;
    const before = food();
    settle(contextFor(w, sim, belowSystem), w.entities['breach']![0]!);
    return before - food();
  };

  it('eat by their number, less those driven off', () => {
    const each = content.below.beasts.find((b) => b.id === 'giant-spider')!.takes.food;
    expect(eaten(0)).toBe(3 * each);
    expect(eaten(1)).toBe(2 * each);
  });
});
