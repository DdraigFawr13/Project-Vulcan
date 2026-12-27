// The danger line's words (P8 Slice 10, V-440 q1, q3): what it names, what it drops when it is too
// long, and which ends still wait to be read.
import { describe, expect, it } from 'vitest';
import type { DangersView, LedgerLine } from '../worker/index.ts';
import { topNews } from './alerts.ts';
import { keyOf, named, tails, unread } from './dangerline.ts';

type Line = DangersView['now'][number];
const line = (id: number, small = false): Line => ({
  ...{ id, kind: 'raid', what: `d${id}`, where: '', when: '' },
  ...(small && { small: true as const }),
});

describe('the danger line', () => {
  it('drops the place, then the days, when it is too long', () => {
    expect(tails({ where: 'north-west', when: '6 days left' })).toEqual([
      ...[' north-west · 6 days left', ' · 6 days left', ''],
    ]);
    expect(tails({ where: 'north-west', when: '' })).toEqual([' north-west', '']);
    expect(tails({ where: '', when: '' })).toEqual(['']);
  });

  it('names the gravest that has not shrunk to a "!"', () => {
    expect(named([line(1), line(2)])?.id).toBe(1);
    expect(named([line(1, true), line(2)])?.id).toBe(2);
    expect(named([line(1, true), line(2, true)])?.id).toBe(1);
    expect(named([])).toBeUndefined();
  });

  it('is not drawn again when its foes only move', () => {
    const at = (x: number) => ({ ...line(1), at: { x, y: 4 } });
    expect(keyOf(at(3), 1, [])).toBe(keyOf(at(9), 1, []));
    expect(keyOf(at(3), 1, [])).not.toBe(keyOf({ ...at(3), what: 'other' }, 1, []));
    expect(keyOf(at(3), 1, [])).not.toBe(keyOf(at(3), 2, []));
  });

  it('keeps an end until it is opened, but not one from before play began', () => {
    const over = [90, 50, 10].map((at) => ({ id: at, words: 'the raid', at }));
    const ids = (opened: number[]) =>
      unread({ now: [], over, count: '' }, 10, new Set(opened)).map((o) => o.id);
    expect(ids([])).toEqual([90, 50]);
    expect(ids([90])).toEqual([50]);
  });
});

describe('the news once a danger is over', () => {
  const says = (id: number, more: Partial<LedgerLine> = {}) =>
    ({ id, tick: id, ...more }) as LedgerLine;
  // Newest first: small news, the raid's end, a torch, the bell, the raiders' coming.
  const list = [
    ...[says(9), says(8, { ends: [4, 5] }), says(7)],
    ...[says(5, { dire: true }), says(4, { dire: true })],
  ];
  const top = (all: LedgerLine[], ids: number[]) => topNews(all, new Set(ids))?.id;

  it('leads with the end, not with its own beginning', () => {
    expect(top(list, [9, 8, 7, 5, 4])).toBe(8);
    // Before the end was told, the attack led.
    expect(top([list[2]!, list[3]!, list[4]!], [7, 5, 4])).toBe(5);
  });

  it('leaves a death in it at the head, and another attack', () => {
    const death = says(6, { dire: true });
    const all = [...list.slice(0, 3), death, ...list.slice(3)];
    expect(top(all, [9, 8, 7, 6, 5, 4])).toBe(6);
  });

  it('is news like any other once the beginning was read', () => {
    expect(top(list, [9, 8])).toBe(9);
  });
});
