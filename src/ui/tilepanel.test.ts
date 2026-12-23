import { describe, expect, it } from 'vitest';
import type { TileView } from '../worker/index.ts';
import { tileNames } from './tilepanel.ts';

// The name and soft line of a tapped thing's sheet (8U Slice 6): the thing first, the tile after.
const tile = (over: object) => ({ x: 12, y: 30, z: 0, ground: 'meadow', ...over }) as TileView;

describe("a tapped thing's name", () => {
  it('is the tile on bare ground, with its ground and how deep it lies', () => {
    expect(tileNames(tile({}))).toEqual({ title: 'Tile 12, 30', sub: 'Meadow' });
    expect(tileNames(tile({ z: 2, ground: 'granite' })).sub).toBe('Granite, 2 levels down');
  });
  it('is the home for a bed with an owner, else the piece and its room', () => {
    const room = { name: 'the cottage' };
    const bed = { name: 'bed', owner: 'Stena' };
    expect(tileNames(tile({ room, piece: bed }))).toEqual({
      title: 'The cottage',
      sub: 'A bed · tile 12, 30',
    });
    expect(tileNames(tile({ room, piece: { name: 'oven' } }))).toEqual({
      title: 'An oven',
      sub: 'In the cottage · tile 12, 30',
    });
  });
  it('is who lies in a grave, and a workplace by its own soft line', () => {
    const place = { name: 'Grave', sub: 'Since Day 3', who: 'Modin' };
    expect(tileNames(tile({ place }))).toEqual({ title: 'Modin', sub: 'A grave · since Day 3' });
    expect(tileNames(tile({ place: { name: 'Smithy', sub: 'Idle' } })).title).toBe('Smithy');
  });
  it('is what is planned here, by the whole it belongs to', () => {
    const plan = { name: 'wall' };
    expect(tileNames(tile({ plan })).title).toBe('Wall');
    expect(tileNames(tile({ plan, house: { name: 'the longhouse' } }))).toEqual({
      title: 'The longhouse',
      sub: 'Wall · tile 12, 30',
    });
  });
});
