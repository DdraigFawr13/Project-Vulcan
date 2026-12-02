import { describe, expect, it } from 'vitest';
import { orderMatch, tableOf, type Run } from '../same-stats.mjs';

const run = (valley: string, over: Partial<Run> = {}): Run => ({
  valley,
  years: 2,
  alive: [5, 6],
  first: { a: 1, b: 2, c: 3, d: 4 },
  moments: { wed: 2, calling: 1, ambition: 4, met: 2, faction: 0, dark: 1, turning: null },
  ambitions: { set: 4, met: 2, failed: 1, open: 1 },
  factions: [],
  leans: null,
  time: { work: 50, pastime: 0, nothing: 40, other: 10 },
  ...over,
});

describe('sameness check sums', () => {
  it('matches the same order at 1, a reversed one at -1, and skips kinds seen late', () => {
    const a = { a: 1, b: 2, c: 3, d: 4, late: 900 };
    expect(orderMatch(a, { a: 5, b: 6, c: 7, d: 8 }, 100)).toEqual({ r: 1, n: 4 });
    expect(orderMatch(a, { a: 8, b: 7, c: 6, d: 5, late: 1 }, 100)).toEqual({ r: -1, n: 4 });
    expect(orderMatch({ a: 1 }, { a: 2 }, 100).r).toBeNull();
  });

  it('prints each valley, the factions with their cause and the done-whens it can judge', () => {
    const other = run('smoke/2', {
      first: { a: 4, b: 3, c: 2, d: 1 },
      factions: [{ name: 'The Hungry', members: 3, cause: 'Food: Ration', state: 'open' }],
      time: { work: 80, pastime: 10, nothing: 10, other: 0 },
    });
    const table = tableOf([run('anvil/1'), other], 1000);
    expect(table).toContain('| anvil/1 ~ smoke/2 | -1.00 | 4 |');
    expect(table).toContain('| anvil/1 | 6 | 1 | 0.5 | 2 | 1 | 0 | 0.5 | - |');
    expect(table).toContain('The Hungry (3, Food: Ration, open)');
    // Failed 2 of 6 ended (33%) is inside 23-43; nothing 40% on anvil misses; leans are not built.
    expect(table).toContain('| ambitions failed | 33% | 23-43% | yes |');
    expect(table).toContain('| nothing to do, worst valley | 40% | < 15% | no |');
    expect(table).toContain('| leans across the valleys | 0 | >= 3 | not yet |');
  });
});
