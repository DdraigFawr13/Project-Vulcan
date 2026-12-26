// P8 Slice 7 part 2 (V-434 q4): a great cave opened on the deepest level is the old dark, which
// wakes the dead once and hides no beast; a smaller one, or one higher up, is a home like any other.
import { expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { allLines, createSim, createWorld } from '../index.ts';
import { reachLevel } from '../map/levels.ts';
import { contextFor } from '../sim/system.ts';
import { belowSystem } from './system.ts';
import { densOf } from './tables.ts';

const kind = (id: string) => content.terrain.kinds.findIndex((k) => k.id === id);

it.each([
  [4, 10, true],
  [4, 9, false],
  [3, 10, false],
] as const)('on level %i, 15 by %i tiles: wakes the dead %s', (level, high, wakes) => {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  const ctx = contextFor(w, sim, belowSystem);
  const { width: W, startX: x0, startY: y0 } = w.map;
  reachLevel(ctx, level, w.begunEvent);
  const layer = w.map.levels[level - 1]!;
  // The cave in solid rock, all of it seen.
  const hall = (left: number) => {
    for (let y = y0 - 2; y <= y0 + high + 2; y += 1)
      for (let x = left - 2; x <= left + 17; x += 1) {
        const cave = y >= y0 && y < y0 + high && x >= left && x < left + 15;
        const i = y * W + x;
        layer.tiles[i] = kind(cave ? 'cave-floor' : 'limestone');
        layer.features[i] = 0;
        layer.known[i] = 1;
      }
  };
  const open = (x: number) => {
    const data = { x, y: y0, level, tiles: 15 * high, what: 'a cave' };
    const line = ctx.emit('map.opened', { data });
    for (let i = 0; i < 60; i += 1, w.tick += 1) belowSystem.run!(ctx);
    return line;
  };
  hall(x0);
  const opened = open(x0);
  // Met again from another side, or in another hall down there, it is awake already.
  open(x0);
  hall(x0 + 30);
  open(x0 + 30);
  const woke = allLines(w).filter((e) => e.type === 'below.woke');
  expect(woke.map((e) => e.causes)).toEqual(wakes ? [[opened]] : []);
  expect(densOf(w)).toHaveLength(wakes ? 0 : 2);
});
