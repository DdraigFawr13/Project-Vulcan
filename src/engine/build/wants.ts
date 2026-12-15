// What rooms lack and where it goes (P3.4, V-049's rule for furniture: colonists choose). A room
// with a role (it has beds) lacks what its role's `wants` list says: a bed for each sleeper, then
// a table, a chair each, a chest and a shelf. Beds always come first, in the room with the most
// sleepers lacking one. The bench comes before any of it. A piece is sited by its kind's `place`
// hint, away from the door and its way in, which always stays clear; it blocks no one's way.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { itemsOf, raiseStock } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { anyBench, bedOwnedBy, furnitureOf } from './furniture.ts';
import { HEARTH } from './hearths.ts';
import {
  crowdedIn,
  hallName,
  INN_SCHOOL,
  INN_TAVERN,
  mainOf,
  nthOf,
  rowsOf,
  sizeOf,
} from './houses.ts';
import { roomAt, roomTilesAt, type Room } from './rooms.ts';
import { loomWant } from './loom.ts';
import { stillWant } from './still.ts';
import { householdOf } from './beds.ts';
import { whoseOf } from './homes.ts';
import { housesOf, rectOf } from './site.ts';

export interface RoomRow {
  h: EntityRow;
  room: Room;
}

/** A piece a room lacks, and where it would go. */
export interface Want {
  kind: string;
  rr: RoomRow;
  at: { x: number; y: number; facing: string };
  /** How many of the kind it has, and how many it should. */
  have: number;
  need: number;
  /** Why it is wanted, when that is not the room's lack (the loom, P5.5). */
  why?: string;
}

/** Every built house room that is closed off, in house order. */
export function roomsOf(world: WorldState, content: EngineContent): RoomRow[] {
  return housesOf(world)
    .filter((h) => h['state'] === 'built')
    .flatMap((h) => {
      const r = rectOf(h);
      const room = roomAt(world, content, r.x + 1, r.y + 1);
      return room ? [{ h, room }] : [];
    });
}

/** The floor tiles of every room `roomsOf` gives, as one set (speed pass: their tiles alone). */
export function roomFloors(world: WorldState, content: EngineContent): Set<number> {
  const out = new Set<number>();
  for (const h of housesOf(world)) {
    if (h['state'] !== 'built') continue;
    const r = rectOf(h);
    for (const i of roomTilesAt(world, content, r.x + 1, r.y + 1) ?? []) out.add(i);
  }
  return out;
}

/** "cottage", or "cottage's second room" for a room added to it. */
export function roomName(world: WorldState, content: EngineContent, h: EntityRow): string {
  if (h['sick']) return h['sick'] === 2 ? 'sick-house' : 'sickroom';
  if (h['inn']) return hallName(h['inn']);
  const main = mainOf(world, h);
  // The hall, and a home of one's own (P5.14).
  const name = main['hall']
    ? 'hall'
    : main['owner']
      ? `${whoseOf(world, householdOf(world, main['owner'] as number))} home`
      : sizeOf(content, main).name;
  return h['of']
    ? `${name}'s ${nthOf(rowsOf(world, main).findIndex((o) => o.id === h.id))} room`
    : name;
}

const DIRS = [
  ['n', 0, -1],
  ['e', 1, 0],
  ['s', 0, 1],
  ['w', -1, 0],
] as const;
const dirOf = (dx: number, dy: number): string =>
  Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'n' : 's') : dx > 0 ? 'e' : 'w';

/** Where a piece of `kind` would go in the room, or undefined when it has no free tile. */
export function siteFor(
  world: WorldState,
  content: EngineContent,
  rr: RoomRow,
  kind: string,
): { x: number; y: number; facing: string } | undefined {
  const f = floorOf(world, content, rr, kind);
  if (!f.free.length || !leavesBedRoom(f)) return undefined;
  const place = content.buildings.furniture.kinds.find((k) => k.id === kind)!.place;
  const pick = pickTile(f, place);
  if (pick === undefined) return undefined;
  const { x, y } = xyOf(f, pick);
  return { x, y, facing: facingOf(f, pick) };
}

/** A room's floor as one piece of `kind` sees it: the pieces and items on it and its free tiles. */
interface Floor {
  world: WorldState;
  content: EngineContent;
  room: Room;
  kind: string;
  width: number;
  pieces: EntityRow[];
  lying: EntityRow[];
  free: number[];
}

const xyOf = (f: Floor, i: number) => ({ x: i % f.width, y: Math.floor(i / f.width) });
const idxOf = (f: Floor, e: EntityRow) => (e['y'] as number) * f.width + (e['x'] as number);

function floorOf(world: WorldState, content: EngineContent, rr: RoomRow, kind: string): Floor {
  const { room } = rr;
  const width = world.map.width;
  const inside = new Set(room.tiles);
  // The tile just inside each door stays clear: it is the way in.
  const wayIn = new Set(
    room.doorTiles
      .flatMap((d) => [d - 1, d + 1, d - width, d + width])
      .filter((i) => inside.has(i)),
  );
  const f: Floor = { world, content, room, kind, width, pieces: [], lying: [], free: [] };
  f.pieces = furnitureOf(world).filter((p) => p['z'] === 0 && inside.has(idxOf(f, p)));
  // What lies on the room's tiles (a bedroll, a pile) and the pieces: those tiles are taken.
  f.lying = itemsOf(world).filter((i) => !i['holder'] && i['z'] === 0 && inside.has(idxOf(f, i)));
  // A bed may stand where a sleeper's bedroll lies: the roll goes when they claim it.
  const blocking = f.lying.filter((i) => kind !== 'bed' || i['kind'] !== content.life.cart.bedroll);
  const taken = new Set([...blocking.map((e) => idxOf(f, e)), ...f.pieces.map((e) => idxOf(f, e))]);
  const hearthTile = keptForHearth(f, rr);
  f.free = room.tiles
    .filter((i) => !wayIn.has(i) && !taken.has(i) && i !== hearthTile)
    .sort((a, b) => a - b);
  return f;
}

/** A room keeps its hearth's tile free until it has one (P3.6, V-068): nothing else takes the
 * floor the hearth would stand on, or a room furnished in summer has no tile left for one when
 * the cold comes. Every house size leaves room for its beds beside it (buildings.json). */
function keptForHearth(f: Floor, rr: RoomRow): number {
  if (f.kind === HEARTH || f.pieces.some((p) => p['kind'] === HEARTH)) return -1;
  const keep = siteFor(f.world, f.content, rr, HEARTH);
  return keep ? keep.y * f.width + keep.x : -1;
}

/** Beds first (P3.4): other pieces (not the bench beds are made at) leave a tile for each
 * sleeper here without a bed, and one more while anyone in the colony has none, or a late
 * sleeper finds the floor full. */
function leavesBedRoom(f: Floor): boolean {
  if (f.kind === 'bed' || f.kind === 'bench' || f.kind === HEARTH) return true;
  const bedless = (f.world.entities['person'] ?? []).some(
    (p) => p['status'] === 'alive' && !bedOwnedBy(f.world, p.id),
  );
  return f.free.length > Math.max(0, f.room.sleepers - f.room.bedPieces) + (bedless ? 1 : 0);
}

function wallSide(f: Floor, i: number) {
  const isWall = (j: number) =>
    f.content.buildings.parts[f.world.map.built[j]! - 1]?.kind === 'wall';
  return DIRS.find(([, dx, dy]) => isWall(i + dx + dy * f.width));
}

function cheb(f: Floor, a: number, b: number): number {
  const [p, q] = [xyOf(f, a), xyOf(f, b)];
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
}

const apart = (f: Floor, i: number, from: number[]) =>
  Math.min(99, ...from.map((j) => cheb(f, i, j)));
const awayDoor = (f: Floor, i: number) => Math.min(3, apart(f, i, f.room.doorTiles));
const ofKind = (f: Floor, k: string) =>
  f.pieces.filter((p) => p['kind'] === k).map((p) => idxOf(f, p));

function best(list: number[], score: (i: number) => number): number | undefined {
  return list.reduce<number | undefined>(
    (b, i) => (b === undefined || score(i) > score(b) ? i : b),
    undefined,
  );
}

/** Free tiles beside a piece of kind `k`. */
function beside(f: Floor, k: string): number[] {
  const near = ofKind(f, k).flatMap((j) => [j - 1, j + 1, j - f.width, j + f.width]);
  return f.free.filter((i) => near.includes(i));
}

/** The tile the piece takes, by its kind's `place` hint. */
function pickTile(f: Floor, place: string): number | undefined {
  if (place === 'beside table' && beside(f, 'table').length) return beside(f, 'table')[0];
  if (place === 'bed foot' && beside(f, 'bed').length) return beside(f, 'bed')[0];
  if (place === 'middle' || place === 'beside table' || place === 'centre')
    return middleTile(f, place);
  // Against a wall, as far from the door (and, but for a bed, from the beds) as it can be.
  const walls = f.free.filter((i) => wallSide(f, i));
  const rolls = f.lying
    .filter((it) => it['kind'] === f.content.life.cart.bedroll)
    .map((e) => idxOf(f, e));
  const beds = [...ofKind(f, 'bed'), ...rolls];
  return best(
    walls.length ? walls : f.free,
    (i) => 1000 * awayDoor(f, i) + (f.kind === 'bed' ? 0 : apart(f, i, beds)),
  );
}

/** Away from the walls and door, nearest the middle; a hearth ('centre') takes the free tile
 * nearest the middle, wall or not. */
function middleTile(f: Floor, place: string): number | undefined {
  const open = f.free.filter((i) => !wallSide(f, i));
  const list = open.length && place !== 'centre' ? open : f.free;
  const tiles = f.room.tiles;
  const sx = tiles.reduce((s, i) => s + xyOf(f, i).x, 0);
  const sy = tiles.reduce((s, i) => s + xyOf(f, i).y, 0);
  const n = tiles.length;
  return best(
    list,
    (i) =>
      (place === 'centre' ? 0 : 100 * awayDoor(f, i)) -
      Math.abs(xyOf(f, i).x * n - sx) -
      Math.abs(xyOf(f, i).y * n - sy),
  );
}

/** A bed lies along its wall; a chair faces the table; anything else faces away from its wall. */
function facingOf(f: Floor, pick: number): string {
  const { x, y } = xyOf(f, pick);
  const wall = wallSide(f, pick);
  if (f.kind === 'bed') return wall && (wall[0] === 'n' || wall[0] === 's') ? 'v' : 'h';
  if (f.kind === 'chair') {
    const t = ofKind(f, 'table')[0];
    return t === undefined ? 's' : dirOf(xyOf(f, t).x - x, xyOf(f, t).y - y);
  }
  return wall ? DIRS[(DIRS.indexOf(wall) + 2) % 4]![0] : 's';
}

/** What a room lacks, in the order of its role's wants: counts include pieces still planned. */
export function lacks(world: WorldState, content: EngineContent, rr: RoomRow) {
  // The sickroom's wants are its beds alone (spareBed).
  // The tithe barn and a new hall building (6D) want none.
  if (rr.h['sick'] || (rr.h['inn'] && rr.h['inn'] !== INN_TAVERN && rr.h['inn'] !== INN_SCHOOL))
    return [];
  // The tavern's (6B) are its own list: a counter, casks, the brewing tub, tables and chairs.
  const kinds = rr.h['inn']
    ? (rr.h['inn'] === INN_SCHOOL ? content.teach.school.build : content.tavern.build).wants
    : (content.buildings.rooms.wants.find((w) => w.role === rr.room.role?.id)?.kinds ?? []);
  const inside = new Set(rr.room.tiles);
  const width = world.map.width;
  const have = (k: string) =>
    furnitureOf(world).filter(
      (f) =>
        f['kind'] === k &&
        f['z'] === 0 &&
        inside.has((f['y'] as number) * width + (f['x'] as number)),
    ).length;
  return kinds.map((w) => {
    const need = 'count' in w ? w.count : w.per === 'sleeper' ? rr.room.sleepers : 1;
    return { kind: w.kind, have: have(w.kind), need };
  });
}

/** A room added for privacy (grow.ts) has no sleeper yet, so no role and no wants: it lacks one
 * bed while someone in its house is crowded, for them to move to (claim.ts). */
function spareBed(
  world: WorldState,
  content: EngineContent,
  rr: RoomRow,
): Omit<Want, 'rr' | 'at'> | undefined {
  const { room, h } = rr;
  const inside = new Set(room.tiles);
  const width = world.map.width;
  // Beds here, counting those still planned.
  const beds = furnitureOf(world).filter(
    (f) =>
      f['kind'] === 'bed' &&
      f['z'] === 0 &&
      inside.has((f['y'] as number) * width + (f['x'] as number)),
  ).length;
  // The sickroom (P5.6) wants its `health.sickroom.beds`, the sick-house (P6.5) its own.
  const need = (h['sick'] === 2 ? content.health.sickhouse : content.health.sickroom).beds;
  if (h['sick']) return beds < need ? { kind: 'bed', have: beds, need } : undefined;
  if (!h['of'] || room.sleepers) return undefined;
  if (beds) return undefined;
  return crowdedIn(world, mainOf(world, h)).length ? { kind: 'bed', have: 0, need: 1 } : undefined;
}

/** The next piece to make: a bed in the room with the most sleepers lacking one, else the first
 * thing the room with the most sleepers lacks. Only what has a free tile to go on. */
export function nextWant(world: WorldState, content: EngineContent): Want | undefined {
  const rooms = roomsOf(world, content);
  let bed: Want | undefined;
  for (const rr of rooms) {
    const l =
      lacks(world, content, rr).find((w) => w.kind === 'bed' && w.have < w.need) ??
      spareBed(world, content, rr);
    if (!l || (bed && l.need - l.have <= bed.need - bed.have)) continue;
    const at = siteFor(world, content, rr, 'bed');
    if (at) bed = { ...l, rr, at };
  }
  if (bed) return bed;
  const loom = loomWant(world, content);
  if (loom) return loom;
  const still = stillWant(world, content);
  if (still) return still;
  const order = [...rooms].sort((a, b) => b.room.sleepers - a.room.sleepers);
  for (const rr of order) {
    const wants = lacks(world, content, rr);
    // Beds first in a room too: nothing else takes the floor a sleeper's bed would stand on.
    const bedsLack = wants.some((w) => w.kind === 'bed' && w.have < w.need);
    for (const l of wants) {
      if (bedsLack && l.kind !== 'bed') continue;
      // A hearth is the builders' to plan and make (hearths.ts), not carpentry's.
      if (l.have >= l.need || content.buildings.furniture.kinds.find((k) => k.id === l.kind)?.job)
        continue;
      const at = siteFor(world, content, rr, l.kind);
      if (at) return { ...l, rr, at };
    }
  }
  return undefined;
}

/** Once a built room lacks furniture and there is no bench, the best crafter sets one up in the
 * largest room that has space, against a wall away from the door and the beds. */
export function planBench(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (anyBench(world) || !nextWant(world, content)) return;
  const trade = content.jobs.find((j) => j.id === content.buildings.furniture.job)?.skill;
  const skill = (p: EntityRow) =>
    (world.entities['skill'] ?? []).find((s) => s['person'] === p.id && s['skill'] === trade)?.[
      'level'
    ] as number;
  const maker = (world.entities['person'] ?? [])
    .filter((p) => p['status'] === 'alive')
    .reduce<EntityRow | undefined>((b, p) => (!b || skill(p) > skill(b) ? p : b), undefined);
  if (!maker) return;
  const rooms = [...roomsOf(world, content)].sort(
    (a, b) => b.room.tiles.length - a.room.tiles.length,
  );
  for (const rr of rooms) {
    const at = siteFor(world, content, rr, 'bench');
    if (!at) continue;
    const line = ctx.emit('furniture.benchPlaced', {
      causes: [rr.h['built'] as number],
      actors: [maker.id],
      data: { maker: maker['name'] as string, room: roomName(world, content, rr.h) },
    });
    addEntity(world, 'furniture', {
      ...{ kind: 'bench', x: at.x, y: at.y, z: 0, facing: at.facing, quality: 0, maker: 0 },
      ...{ owner: 0, made: 0, line, state: 'plan', have: 0, work: -1, waited: 0 },
    });
    raiseStock(ctx, content.buildings.furniture.material, 'bench', line);
    return;
  }
}

/** A number that changes whenever what a room lacks could: houses built, pieces made or planned,
 * beds owned, people crowded, bedrolls laid. A want searched for in vain need not be searched for again until it
 * changes. Always 1 or more. */
export function wantSignature(world: WorldState, content: EngineContent): number {
  const rolls = itemsOf(world).filter(
    (i) => i['kind'] === content.life.cart.bedroll && i['state'] === 'laid' && !i['holder'],
  );
  const pieces = furnitureOf(world);
  let sig = 1 + rolls.length;
  sig = sig * 31 + pieces.length;
  sig = sig * 31 + pieces.filter((f) => f['state'] === 'built').length;
  sig = sig * 31 + pieces.filter((f) => f['owner']).length;
  sig = sig * 31 + housesOf(world).filter((h) => h['state'] === 'built').length;
  // A spare bed is wanted for whoever is crowded (phase review), so their count is in it too.
  const crowded = (world.entities['need'] ?? []).filter(
    (n) => n['need'] === 'privacy' && n['low'],
  ).length;
  sig = sig * 31 + crowded;
  // Fleece or flax to weave can make a loom wanted (P5.5).
  sig = sig * 31 + +!!loomWant(world, content);
  // Someone who could work a still (P7 Slice 6).
  sig = sig * 31 + +!!stillWant(world, content);
  // Each bedroll's tile, scrambled so a move changes the sum (a plain x + 7y missed a move of
  // 7 east and 1 north, found in the phase review).
  const { width } = world.map;
  const tiles = rolls.reduce(
    (n, i) => (n + Math.imul((i['y'] as number) * width + (i['x'] as number) + 1, 0x9e3779b1)) | 0,
    0,
  );
  return (sig * 1009 + tiles) >>> 0 || 1;
}
