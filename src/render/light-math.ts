// Where light falls on the map at night (8U Slice 7), worked out without Phaser. A light in a room
// stays in it: it lights the room's tiles and the near side of its walls, and spills a little way out
// of its doors. A fire in the open lights the ground round it, and only faintly any room it reaches.
// Pictures only: which fires burn and how far they reach come from the snapshot.

/** Texels a tile's side has on the light map: two art pixels each. */
export const TEXELS = 16;
/** How far into a wall's tile its band's far side stands from the room, in tiles. */
const BAND = 22 / 32;
/** How far light spills from a door, and how strong it is there against the room's. */
const SPILL = 1.45;
const SPILL_ALPHA = 0.7;
/** What an open fire gives inside a room it reaches. */
const THROUGH = 0.3;
/** Ground joined past this many tiles is the open, not a room. */
const MOST = 400;
/** Steps of light, dithered into one another. */
const STEPS = 7;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** What stands on a tile for light: nothing, a wall, a door or bare rock, which walls the rooms cut
 * in it (6F Slice 6). */
export const [CLEAR, WALL, DOOR, ROCK] = [0, 1, 2, 3];

export interface Grid {
  width: number;
  height: number;
  /** CLEAR, WALL, DOOR or ROCK for tile index `i`. */
  at(i: number): number;
}

export interface Room {
  tiles: Set<number>;
  doors: number[];
}

export interface Light {
  /** Its middle, in tiles. */
  x: number;
  y: number;
  /** How far it reaches in tiles, and how strong it is at its middle (about 1). */
  reach: number;
  strength: number;
  /** The room it burns in; none for a fire in the open. */
  room?: Room | undefined;
}

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
/** Hours either side of dusk and of first light the light takes to turn. */
const RAMP = 0.75;

/** How far into night the clock is, 0 (day) to 1 (dark), easing through dusk and dawn. */
export function nightOf(clock: {
  hour: number;
  minute: number;
  dawn: number;
  dusk: number;
}): number {
  const h = clock.hour + clock.minute / 60;
  const past = (at: number) => clamp((h - at + RAMP) / (2 * RAMP));
  const t = h >= 12 ? past(clock.dusk) : 1 - past(clock.dawn);
  return t * t * (3 - 2 * t);
}

/** The room tile (x, y) lies in, or undefined on a wall, a door or open ground. `seen` gathers the
 * tiles walked, all of them the open if it is no room. */
export function roomAround(
  grid: Grid,
  x: number,
  y: number,
  seen = new Set<number>(),
): Room | undefined {
  const { width, height } = grid;
  const tiles = seen;
  const doors = new Set<number>();
  const next = [[x, y] as const];
  while (next.length) {
    const [cx, cy] = next.pop()!;
    if (cx < 0 || cy < 0 || cx >= width || cy >= height) return undefined;
    const i = cy * width + cx;
    const kind = grid.at(i);
    if (kind === DOOR) doors.add(i);
    if (kind !== CLEAR || tiles.has(i)) continue;
    if (tiles.size === MOST) return undefined;
    tiles.add(i);
    next.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return tiles.size ? { tiles, doors: [...doors] } : undefined;
}

/** The room whose tiles fill the box, for the snapshot's candlelit rooms. */
export function roomInBox(
  grid: Grid,
  box: { x: number; y: number; w: number; h: number },
): Room | undefined {
  const seen = new Set<number>();
  for (let y = box.y; y < box.y + box.h; y += 1)
    for (let x = box.x; x < box.x + box.w; x += 1) {
      if (seen.has(y * grid.width + x)) continue;
      const room = roomAround(grid, x, y);
      if (!room) continue;
      for (const i of room.tiles) seen.add(i);
      const xs = [...room.tiles].map((i) => i % grid.width);
      const ys = [...room.tiles].map((i) => Math.floor(i / grid.width));
      const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
      if (x0 !== box.x || y0 !== box.y) continue;
      if (Math.max(...xs) - x0 + 1 === box.w && Math.max(...ys) - y0 + 1 === box.h) return room;
    }
  return undefined;
}

/** The box itself as a room, for one whose walls let light by (hurdles) and so close nothing in. */
export function boxRoom(grid: Grid, box: { x: number; y: number; w: number; h: number }): Room {
  const tiles = new Set<number>();
  for (let y = box.y; y < box.y + box.h; y += 1)
    for (let x = box.x; x < box.x + box.w; x += 1) tiles.add(y * grid.width + x);
  return { tiles, doors: [] };
}

/** How far (px, py) is from the nearest tile of `room` round tile (x, y), the longer way. */
function offRoom(room: Room, width: number, x: number, y: number, px: number, py: number): number {
  let near = Infinity;
  for (let dy = -1; dy <= 1; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      if (!room.tiles.has((y + dy) * width + x + dx)) continue;
      const ax = Math.max(x + dx - px, px - (x + dx + 1), 0);
      const ay = Math.max(y + dy - py, py - (y + dy + 1), 0);
      near = Math.min(near, Math.max(ax, ay));
    }
  return near;
}

const fall = (d: number, bend: number): number => (d >= 1 ? 0 : (1 - d) * (1 - d * bend) * 1.5);

/** What a light in a room gives at point (px, py) of tile (x, y). */
function fromRoom(l: Light, room: Room, grid: Grid, x: number, y: number, px: number, py: number) {
  const i = y * grid.width + x;
  const kind = grid.at(i);
  const lit = room.tiles.has(i) || (kind === DOOR && room.doors.includes(i));
  if (lit || (kind !== CLEAR && offRoom(room, grid.width, x, y, px, py) <= BAND))
    return fall(Math.hypot(px - l.x, py - l.y) / l.reach, 0.4) * l.strength;
  if (kind !== CLEAR) return 0;
  let most = 0;
  for (const d of room.doors) {
    const [dx, dy] = [px - (d % grid.width) - 0.5, py - Math.floor(d / grid.width) - 0.5];
    most = Math.max(most, (1 - Math.hypot(dx, dy) / SPILL) * SPILL_ALPHA * l.strength);
  }
  return most;
}

/** The light on every lit tile: its texels' light (0 to 1 and over), by tile index. */
export function lightOn(lights: readonly Light[], grid: Grid): Map<number, Float32Array> {
  const out = new Map<number, Float32Array>();
  const rooms = new Map<number, boolean>();
  const indoors = (x: number, y: number): boolean => {
    const i = y * grid.width + x;
    const known = rooms.get(i);
    if (known !== undefined) return known;
    const walked = new Set<number>();
    const room = roomAround(grid, x, y, walked);
    for (const t of [i, ...walked]) rooms.set(t, !!room);
    return !!room;
  };
  for (const l of lights) {
    const far = l.reach + (l.room ? SPILL : 0);
    for (let y = Math.max(0, Math.floor(l.y - far)); y < Math.min(grid.height, l.y + far); y += 1)
      for (
        let x = Math.max(0, Math.floor(l.x - far));
        x < Math.min(grid.width, l.x + far);
        x += 1
      ) {
        const through = l.room || !indoors(x, y) ? 1 : THROUGH;
        addTile(out, l, grid, x, y, through);
      }
  }
  return out;
}

/** Adds one light to one tile's texels. */
function addTile(
  out: Map<number, Float32Array>,
  l: Light,
  grid: Grid,
  x: number,
  y: number,
  through: number,
): void {
  const i = y * grid.width + x;
  let texels = out.get(i);
  for (let k = 0; k < TEXELS * TEXELS; k += 1) {
    const px = x + ((k % TEXELS) + 0.5) / TEXELS;
    const py = y + (Math.floor(k / TEXELS) + 0.5) / TEXELS;
    const v = l.room
      ? fromRoom(l, l.room, grid, x, y, px, py)
      : fall(Math.hypot(px - l.x, (py - l.y) * 1.1) / l.reach, 0.5) * l.strength * through;
    if (v <= 0) continue;
    if (!texels) out.set(i, (texels = new Float32Array(TEXELS * TEXELS)));
    texels[k]! += v;
  }
}

/** Light `v` at texel (tx, ty) as one of a few steps, dithered, 0 to 1. */
export function stepped(v: number, tx: number, ty: number): number {
  const mix = BAYER[(tx & 3) + 4 * (ty & 3)]! / 16 / STEPS;
  return Math.min(1, Math.floor((Math.min(v, 1) + mix) * STEPS) / STEPS);
}
