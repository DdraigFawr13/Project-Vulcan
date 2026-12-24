import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { commonLevel, grouped, levelsDiffer, visibleJobs } from './workheads.ts';

const job = (id: string, level = 3) => ({ job: id, name: id, level, word: '' });
const all = content.work.priority.jobs.map((id) => job(id));

describe('Work sheet headings', () => {
  it('keep every heading job once, under one heading', () => {
    const ids = content.work.priority.headings.flatMap((h) => h.jobs);
    expect(new Set(ids).size).toBe(ids.length);
    expect(content.work.priority.headings.map((h) => h.name)).toEqual([
      'Wild',
      'Stone',
      'Wood',
      'Land',
      'Food',
      'Larder',
      'Mill',
      'Metal',
      'Loom',
      'Care',
      'Lamp',
      'Tavern',
      'School',
    ]);
  });

  it('leave haul, build and tend as plain rows and fold the trades', () => {
    const { plain, groups } = grouped(all);
    expect(plain.map((j) => j.job).sort()).toEqual(['build', 'haul', 'tend']);
    expect(groups.map((g) => [g.name, g.jobs.map((j) => j.job)])).toEqual([
      ['Wild', ['hunt', 'fish', 'scout']],
      ['Stone', ['mine', 'quarry', 'mason', 'limeburn', 'craft-tools']],
      ['Wood', ['fell', 'carpentry', 'fletch', 'thatch']],
      ['Land', ['farm', 'herd', 'forage']],
      ['Food', ['cook']],
      ['Larder', ['cure', 'cooper', 'potter']],
      ['Mill', ['mill', 'bake']],
      ['Metal', ['charcoal', 'smelt', 'smith', 'armour']],
      ['Loom', ['weave', 'tan', 'tailor']],
      ['Care', ['heal', 'gift']],
      ['Lamp', ['chandle', 'beekeep']],
      ['Tavern', ['brew', 'innkeep', 'bard']],
      ['School', ['teach']],
    ]);
  });

  it('hold the mine row back until a shaft exists', () => {
    const rows = all;
    expect(visibleJobs(rows, false).map((j) => j.job)).not.toContain('mine');
    const stone = (shaft: boolean) =>
      grouped(visibleJobs(rows, shaft))
        .groups.find((g) => g.name === 'Stone')!
        .jobs.map((j) => j.job);
    expect(stone(false)).toEqual(['quarry', 'mason', 'limeburn', 'craft-tools']);
    expect(stone(true)).toEqual(['mine', 'quarry', 'mason', 'limeburn', 'craft-tools']);
  });

  it('show the rows’ common level, or the lowest when they differ', () => {
    expect(commonLevel([3, 3])).toBe(3);
    expect(commonLevel([3, 1, 4])).toBe(1);
    expect(levelsDiffer([3, 3])).toBe(false);
    expect(levelsDiffer([3, 1, 4])).toBe(true);
  });
});
