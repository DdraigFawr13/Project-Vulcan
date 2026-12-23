import { describe, expect, it } from 'vitest';
import {
  CLEAR,
  DOOR,
  lightOn,
  nightOf,
  roomAround,
  roomInBox,
  stepped,
  TEXELS,
  WALL,
  type Grid,
} from './light-math.ts';

// Two rooms side by side, walled; only the left one has a door, in its south wall.
const MAP = [
  '..............',
  '..#########...',
  '..#...#...#...',
  '..#...#...#...',
  '..#...#...#...',
  '..##+######...',
  '..............',
  '..............',
];
const WIDTH = MAP[0]!.length;
const grid: Grid = {
  width: WIDTH,
  height: MAP.length,
  at: (i) => ({ '.': CLEAR, '#': WALL, '+': DOOR })[MAP[Math.floor(i / WIDTH)]![i % WIDTH]!]!,
};
const hearth = { x: 4.5, y: 3.5, reach: 7, strength: 1, room: roomAround(grid, 4, 3) };
/** The most light any texel of tile (x, y) has. */
const at = (lit: Map<number, Float32Array>, x: number, y: number): number =>
  Math.max(0, ...(lit.get(y * WIDTH + x) ?? []));

describe('roomAround and roomInBox', () => {
  it('finds a closed room with its doors, and none in the open or on a wall', () => {
    const room = roomAround(grid, 3, 2)!;
    expect(room.tiles.size).toBe(9);
    expect(room.doors).toEqual([5 * WIDTH + 4]);
    expect(roomAround(grid, 0, 0)).toBeUndefined();
    expect(roomAround(grid, 2, 2)).toBeUndefined();
    expect(roomInBox(grid, { x: 7, y: 2, w: 3, h: 3 })!.doors).toEqual([]);
    expect(roomInBox(grid, { x: 7, y: 2, w: 3, h: 2 })).toBeUndefined();
  });
});

describe('lightOn', () => {
  it('keeps a hearth in its room, its walls near side lit, and spills only from the door', () => {
    const lit = lightOn([hearth], grid);
    expect(at(lit, 4, 3)).toBeGreaterThan(1);
    expect(at(lit, 3, 2)).toBeGreaterThan(0.5);
    expect(at(lit, 6, 3)).toBeGreaterThan(0.3);
    // The wall between the rooms is lit on the hearth's side alone.
    const wall = lit.get(3 * WIDTH + 6)!;
    expect(wall[8 * TEXELS]).toBeGreaterThan(0.3);
    expect(wall[8 * TEXELS + TEXELS - 1]).toBe(0);
    // The next room and the ground past the walls stay dark, though well within reach.
    for (const [x, y] of [
      [7, 3],
      [8, 3],
      [1, 3],
      [4, 0],
      [9, 6],
    ] as const)
      expect(at(lit, x, y)).toBe(0);
    expect(at(lit, 4, 6)).toBeGreaterThan(0.2);
  });

  it('lights the ground round an open fire, and a room it reaches only faintly', () => {
    const fire = { x: 11.5, y: 3.5, reach: 5, strength: 1 };
    const lit = lightOn([fire], grid);
    expect(at(lit, 12, 3)).toBeGreaterThan(at(lit, 13, 3));
    expect(at(lit, 13, 3)).toBeGreaterThan(2 * at(lit, 9, 3));
    expect(at(lit, 9, 3)).toBeGreaterThan(0);
  });

  it('adds lights that meet', () => {
    const one = at(lightOn([hearth], grid), 3, 2);
    expect(at(lightOn([hearth, hearth], grid), 3, 2)).toBeCloseTo(2 * one, 4);
  });
});

describe('stepped', () => {
  it('holds dark and full light flat and dithers between two steps', () => {
    const over = (v: number) =>
      new Set(Array.from({ length: 16 }, (_, k) => stepped(v, k % 4, Math.floor(k / 4))));
    expect([...over(0)]).toEqual([0]);
    expect([...over(1.4)]).toEqual([1]);
    expect(over(0.5).size).toBe(2);
    expect(TEXELS % 4).toBe(0);
  });
});

describe('nightOf', () => {
  const clock = (hour: number, minute = 0) => ({ hour, minute, dawn: 7, dusk: 17 });
  it('is day at noon, night at midnight, half way at dusk and dawn', () => {
    expect([12, 0, 23, 16].map((h) => nightOf(clock(h)))).toEqual([0, 1, 1, 0]);
    expect(nightOf(clock(17))).toBeCloseTo(0.5);
    expect(nightOf(clock(7))).toBeCloseTo(0.5);
  });
  it('fades steadily over the 45 minutes either side of dusk', () => {
    const dusk = [975, 990, 1005, 1020, 1035, 1050, 1065].map((m) =>
      nightOf(clock(Math.floor(m / 60), m % 60)),
    );
    expect(dusk[0]).toBe(0);
    expect(dusk.at(-1)).toBe(1);
    for (let k = 1; k < dusk.length; k += 1) expect(dusk[k]!).toBeGreaterThan(dusk[k - 1]!);
  });
});
