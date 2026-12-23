import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import type { LevelArrays } from './chunk-store.ts';
import { CLEAR, DOOR, ROCK, roomAround, WALL } from './light-math.ts';
import { Surface } from './surface.ts';

// A 3 by 3 hollow in a face of rock with a door set in its south side, on a 7 by 7 map.
const SIDE = 7;
const part = (kind: string, not = '') =>
  1 + content.buildings.parts.findIndex((p) => p.kind === kind && !(not && p.art.includes(not)));
const level = () => {
  const of = () => new Uint8Array(SIDE * SIDE);
  const l = { ground: of(), built: of(), things: of(), snowLie: of() } as unknown as LevelArrays;
  l.ground.fill(content.terrain.kinds.findIndex((k) => k.stone));
  const floor = content.terrain.kinds.findIndex((k) => k.id === 'stone-floor');
  for (const y of [2, 3, 4]) for (const x of [2, 3, 4]) l.ground[y * SIDE + x] = floor;
  l.ground[5 * SIDE + 3] = floor;
  l.built[5 * SIDE + 3] = part('door', 'hurdle');
  return l;
};
const surfaceOf = (l: LevelArrays) => {
  const surface = new Surface(() => l);
  surface.setMapSize(SIDE, SIDE);
  surface.place({ x: 0, y: 0, w: SIDE, h: SIDE });
  surface.update();
  return surface;
};

describe('Surface', () => {
  it('walls a home cut in rock with the rock, so its light stays in', () => {
    const { grid } = surfaceOf(level());
    expect([0, 3 * SIDE + 3, 5 * SIDE + 3].map((i) => grid.at(i))).toEqual([ROCK, CLEAR, DOOR]);
    expect(roomAround(grid, 3, 3)).toMatchObject({ doors: [5 * SIDE + 3] });
  });
  it('draws again for a new wall, not for snow', () => {
    const l = level();
    const surface = surfaceOf(l);
    const was = surface.version;
    l.snowLie.fill(1);
    surface.touch();
    surface.update();
    expect([surface.version, surface.snowy]).toEqual([was, true]);
    l.built[3 * SIDE + 3] = part('wall', 'hurdle');
    surface.touch();
    surface.update();
    expect(surface.version).toBe(was + 1);
    expect(surface.grid.at(3 * SIDE + 3)).toBe(WALL);
  });
});
