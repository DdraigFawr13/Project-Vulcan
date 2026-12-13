// The workings' tables (6F Slice 6, V-295): every tile dug below ground, the props that hold
// them, the tiles that fell in and the floods that stop the work.
import type { EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const WORKINGS_TABLES: Schemas = {
  /** A tile dug below ground: where, the terrain kind it was before (a fall puts it back), the
   * shaft whose workings it belongs to (0 for none), the line it was dug under, and the line that
   * said it was left unpropped (0 when a prop held it as it was dug). */
  dug: {
    ...{ x: 'int', y: 'int', z: 'int', rock: 'int', shaft: 'entity', line: 'event' },
    bare: 'event',
  },
  /** A prop of one log: where, the shaft whose workings it holds, the day it was set, `up` or
   * `rotted`, and the line it was set (or last renewed) under. */
  prop: {
    ...{ x: 'int', y: 'int', z: 'int', shaft: 'entity', day: 'int', state: 'text' },
    line: 'event',
  },
  /** A tile that fell in: where, the line, `open` until someone digs through (`cleared`), and
   * the people cut off beyond it. */
  fall: { ...{ x: 'int', y: 'int', z: 'int', line: 'event', state: 'text', cut: 'ints' } },
  /** A flooded working: where (a shaft's foot, or where groundwater broke in), the shaft (0 for
   * none), `rain` or `ground`, the day it drains (-1 while the rain lasts), `wet` until it
   * drains (`drained`), and the line. */
  flood: {
    ...{ x: 'int', y: 'int', z: 'int', shaft: 'entity', how: 'text', until: 'int' },
    ...{ state: 'text', line: 'event' },
  },
};

export const dugOf = (world: WorldState): EntityRow[] => world.entities['dug'] ?? [];
export const propsOf = (world: WorldState): EntityRow[] => world.entities['prop'] ?? [];
export const fallsOf = (world: WorldState): EntityRow[] => world.entities['fall'] ?? [];
export const floodsOf = (world: WorldState): EntityRow[] => world.entities['flood'] ?? [];

/** Tiles apart, the larger of the two offsets. */
export const cheb = (ax: number, ay: number, bx: number, by: number): number =>
  Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** Whether a standing prop holds the tile (x, y) on level `z`: one within `hold` tiles. */
export const held = (world: WorldState, hold: number, x: number, y: number, z: number): boolean =>
  propsOf(world).some(
    (p) =>
      p['state'] === 'up' && p['z'] === z && cheb(p['x'] as number, p['y'] as number, x, y) <= hold,
  );
