import { describe, expect, it } from 'vitest';
import type { BuildView, PersonView, StockView, WalkerView } from '../worker/index.ts';
import { feltOr, fieldsNow, housesNow, waysNow, workNow } from './buildnow.ts';
import { households } from './homes.ts';
import { shortFirst } from './stock.ts';

// The People and Stores pages (8U Slice 4): homes with someone who needs the player come first, what
// runs short comes first, and a folded row on Building never hides what needs the player.

const good = (name: string, have: number, want: number) =>
  ({ good: name, name, have, want }) as StockView;

describe('the Goods page', () => {
  it('puts what runs short first, the emptiest first, and keeps the rest in order', () => {
    const order = shortFirst([
      good('logs', 60, 50),
      good('stone', 0, 0),
      good('ale', 10, 20),
      good('food', 399, 400),
      good('herbs', 0, 12),
    ]);
    expect(order).toEqual(['herbs', 'ale', 'food', 'logs', 'stone']);
  });
});

describe('a Building row says how it stands', () => {
  const view = (over: object) =>
    ({ felt: [], fields: [], houses: [], need: 'none now', ...over }) as unknown as BuildView;

  it('says what people put up with before anything else, in ember', () => {
    const felt = [{ row: 'house', what: 'Crowded rooms', count: '4 of 6 nights' }];
    expect(housesNow(view({ felt }), 2)).toEqual({
      say: 'Crowded rooms: 4 of 6 nights',
      look: true,
    });
    expect(feltOr(view({ felt }), 'road', 'none laid yet')).toEqual({ say: 'none laid yet' });
  });

  it('says when no ground or soil fits', () => {
    expect(housesNow(view({ noGround: true }), 0).look).toBe(true);
    expect(fieldsNow(view({ noField: true })).look).toBe(true);
  });

  it('warns of a great work left untouched once its warning is due', () => {
    const work = (days: number) =>
      workNow({
        words: 'The body is rising.',
        untouched: { days, warn: 10, abandon: 30, text: 'Nothing laid for days.' },
      } as never);
    expect(work(9)).toEqual({ say: 'The body is rising.' });
    expect(work(10)).toEqual({ say: 'Nothing laid for days.', look: true });
  });

  it('counts fields, plans and ways', () => {
    const fields = [
      { tiles: 36, state: 'sown' },
      { tiles: 24, state: 'ripe' },
      { tiles: 12, state: 'plan' },
    ];
    expect(fieldsNow(view({ fields })).say).toBe('60 tiles, 1 planned');
    const way = (state: string) => ({ state, done: 3, tiles: 9 });
    const ways = (...states: string[]) => waysNow(states.map(way) as never);
    expect(ways()).toBe('none laid yet');
    expect(ways('built', 'built')).toBe('2 stretches, 18 tiles laid');
    expect(ways('built', 'plan')).toBe('laying, 3 of 9 tiles');
  });
});

describe('People by home', () => {
  const who = (id: number, over: object = {}) =>
    ({ id, name: `P${id}`, status: 'alive', ...over }) as unknown as PersonView;
  const people = [
    ...[1, 2, 3, 4, 5].map((id) => who(id)),
    who(6, { taken: true }),
    who(7, { status: 'dead' }),
    who(8, { status: 'stranger' }),
    who(9, { status: 'buried' }),
    who(10, { status: 'outlaw' }),
  ];
  const walkers = new Map<number, WalkerView>([
    [3, { id: 3, needsYou: 'Starving' } as WalkerView],
    [7, { id: 7, health: { badge: 'dead' } } as unknown as WalkerView],
  ]);
  const homes = [
    { id: 11, name: 'The hall', people: [1, 7] },
    { id: 12, name: "P2's home", people: [2, 3] },
    { id: 13, name: "P9's home", people: [9] },
  ];

  it('puts homes with someone who needs you first, then the rest, and leaves no one out', () => {
    const all = households(homes, people, walkers);
    expect(all.map((h) => [h.name, h.people, h.needs])).toEqual([
      ["P2's home", [2, 3], 1],
      ['The hall', [1], 0],
      ['No home yet', [4, 5], 0],
      ['Not yet buried', [7], 0],
      ['Outlawed', [10], 0],
      ['Taken by the Fair Folk', [6], 0],
    ]);
  });
});
