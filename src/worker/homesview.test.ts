import { describe, expect, it } from 'vitest';
import { TICKS_PER_HOUR, type EntityRow, type WorldState } from '../engine/index.ts';
import { homesFeed, homesOf } from './homesview.ts';

// Who lives where, for the People page (8U Slice 4). A row of 5 by 5 houses, each on its own ground;
// a person sleeps in the one their laid bedroll is in.

const house = (id: number, slot: number, built: number, over: object = {}): EntityRow =>
  ({ id, x: slot * 6, y: 0, w: 5, h: 5, state: 'built', built, size: 'cottage', ...over }) as never;
const person = (id: number, name: string, arrived: number, status = 'alive'): EntityRow =>
  ({ id, name, arrived, status }) as never;
const roll = (owner: number, slot: number, tile = 0): EntityRow =>
  ({
    id: 100 + owner,
    kind: 'bedroll',
    owner,
    state: 'laid',
    x: slot * 6 + 1 + tile,
    y: 1,
    z: 0,
  }) as never;
const world = (people: EntityRow[], houses: EntityRow[], items: EntityRow[]): WorldState =>
  ({ tick: 0, entities: { person: people, house: houses, item: items } }) as never;

const village = () =>
  world(
    [
      person(1, 'Hild of Glen', 40),
      person(2, 'Ketvald Snow', 0),
      person(3, 'Torna', 0, 'away'),
      person(4, 'Siga', 0, 'buried'),
      person(5, 'Asga', 0),
      person(6, 'Vigil', 0),
    ],
    [house(11, 0, 90), house(12, 1, 20, { hall: true }), house(13, 2, 50, { of: 11 })],
    [roll(1, 0), roll(2, 2), roll(3, 1), roll(4, 1, 1), roll(5, 1, 2)],
  );

describe('homesOf', () => {
  it('lists the homes by when they were built, each with who sleeps there', () => {
    // An added room is its house's; the dead and whoever has no roof are left out.
    expect(homesOf(village())).toEqual([
      { id: 12, name: 'The hall', people: [3, 5] },
      { id: 11, name: "Ketvald's home", people: [2, 1] },
    ]);
  });
});

describe('homesFeed', () => {
  it('sends the homes once, and again when they change or a world loads', () => {
    const feed = homesFeed();
    const w = village();
    expect(feed.next(w)?.homes).toHaveLength(2);
    w.tick += TICKS_PER_HOUR;
    expect(feed.next(w)).toBeUndefined();
    // A move shows within the hour, a death at once.
    w.entities['item']![0]!['x'] = 1 * 6 + 2;
    expect(feed.next(w)).toBeUndefined();
    w.tick += TICKS_PER_HOUR;
    expect(feed.next(w)?.homes[0]?.people).toEqual([3, 5, 1]);
    w.entities['person']![0]!['status'] = 'dead';
    expect(feed.next(w)?.homes[0]?.people).toEqual([3, 5]);
    feed.reset();
    expect(feed.next(w)?.homes).toHaveLength(2);
  });
});
