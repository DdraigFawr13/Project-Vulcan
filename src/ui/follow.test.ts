// Whom the player follows (Phase 8P Slice 6, V-420): kept per valley on the device, over once the
// one followed is dead or gone, held while they are away or taken; and which news stands first.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerLine, PersonView } from '../worker/index.ts';
import { topNews } from './alerts.ts';
import { Follow } from './follow.ts';

const store = new Map<string, string>();
beforeEach(() =>
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  }),
);
afterEach(() => (store.clear(), vi.unstubAllGlobals()));

const person = (id: number, more: Partial<PersonView> = {}) =>
  ({ id, status: 'alive', ...more }) as PersonView;
const taken = { status: 'taken', taken: {} } as unknown as Partial<PersonView>;
const dead = { status: 'dead' } as Partial<PersonView>;

describe('the one followed', () => {
  it('is kept on the device for its own valley, and told to the worker as it opens', () => {
    const told: (number | undefined)[] = [];
    const first = new Follow((id) => told.push(id));
    first.open('a/1', [person(1), person(2)]);
    expect([first.unasked, told]).toEqual([true, [undefined]]);
    first.set(2);
    const again = new Follow((id) => told.push(id));
    again.open('a/1', [person(1), person(2)]);
    expect([again.id, again.unasked, again.over]).toEqual([2, false, false]);
    again.open('b/1', [person(1), person(2)]);
    expect([again.id, again.unasked]).toEqual([undefined, true]);
    expect(told).toEqual([undefined, 2, 2, undefined]);
  });

  it('is over when they die or are nowhere to be found, until their life is read', () => {
    const f = new Follow(() => {});
    f.open('a/1', [person(1)]);
    for (const people of [[person(1, dead)], []]) {
      f.set(1);
      f.people([person(1)]);
      expect(f.over).toBe(false);
      f.people(people);
      expect([f.id, f.over]).toEqual([1, true]);
      f.read(people[0]);
      expect([f.id, f.over]).toEqual([undefined, false]);
    }
  });

  it('is told once when taken and still followed, and again if they come home and die', () => {
    const f = new Follow(() => {});
    f.open('a/1', [person(1)]);
    f.set(1);
    f.people([person(1, taken)]);
    expect(f.over).toBe(true);
    f.read(person(1, taken));
    f.people([person(1, taken)]);
    expect([f.id, f.over]).toEqual([1, false]);
    f.people([person(1)]);
    f.people([person(1, taken)]);
    expect(f.over).toBe(true);
    f.read(person(1, taken));
    f.people([person(1, dead)]);
    expect(f.over).toBe(true);
  });
});

describe('another game of the same valley', () => {
  it('follows nobody when there is no such person in it yet', () => {
    const f = new Follow(() => {});
    f.open('a/1', [person(1), person(9)]);
    f.set(9);
    f.open('a/1', [person(1)]);
    expect([f.id, f.over]).toEqual([undefined, false]);
  });
});

describe('the line of news', () => {
  const line = (id: number, actor: number, dire = false) =>
    ({ id, tick: id, actors: [actor], ...(dire && { dire }) }) as LedgerLine;
  // Newest first: small news of 3, of 1; a death of 2; old news of 1.
  const list = [line(9, 3), line(8, 1), line(7, 2, true), line(6, 1)];
  const top = (unread: number[], followed?: { id: number; over: boolean }) =>
    topNews(list, new Set(unread), followed)?.id;

  it('shows an unread death, then the one followed, then the newest', () => {
    const one = { id: 1, over: false };
    expect(top([9, 8, 7, 6], one)).toBe(7);
    expect(top([9, 8, 6], one)).toBe(8);
    expect(top([9], one)).toBe(9);
    expect(top([9, 8, 6])).toBe(9);
    expect(top([], one)).toBe(9);
  });

  it('shows what a jump just stopped for over an older death, not over a newer one', () => {
    const stop = (at: number, ...ids: number[]) => topNews(list, new Set(ids), undefined, at)?.id;
    expect(stop(8, 9, 8, 7, 6)).toBe(8);
    expect(stop(6, 9, 8, 7, 6)).toBe(7);
    expect(stop(8, 9, 7)).toBe(7); // read since
  });

  it('lets a death or their news go once it is old, but not what a jump stopped for', () => {
    const aged = list.map((l) => ({ ...l, tick: l.id * 100 }));
    const since = (tick: number, stop = 0, id?: number) =>
      topNews(aged, new Set([9, 8, 7, 6]), id ? { id, over: false } : undefined, stop, tick)?.id;
    expect([since(700), since(701)]).toEqual([7, 9]);
    expect([since(800, 0, 1), since(801, 0, 1)]).toEqual([8, 9]);
    expect(since(1000, 7)).toBe(7);
    expect(since(1000)).toBe(9);
  });

  it('knows a death as their news when the worker says whose moment it is', () => {
    const wife = { ...line(5, 2), of: 1 };
    expect(topNews([line(9, 3), wife], new Set([9, 5]), { id: 1, over: false })).toBe(wife);
  });

  it('shows their own last line while their life waits', () => {
    expect(top([9, 7], { id: 1, over: true })).toBe(8);
    expect(topNews([line(9, 3)], new Set([9]), { id: 1, over: true })).toBeUndefined();
  });
});
