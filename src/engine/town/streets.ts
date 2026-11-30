// Street names (6D Slice 7, V-259): daily, a road of `streets.least` tiles or more (a lane or
// the High Street at any length) is named once a built home stands within `streets.near` tiles of
// it: the High Street by its kind; else after what stands on it first in town.json `streets.by`
// (the well: Well Street, the tavern's ale cask: Alehouse Lane, a loom, a forge, the shrine, the
// mill); else after the first household on it. A name is never given twice: a second way that
// would take one is "Back ..." (Slice 8, mock-up q5), a third takes the next choice. The table is the
// town's, so build's road rows stay as they are.
import type { EntityRow, WorldState } from '../core/index.ts';
import {
  CART_YARD,
  furnitureOf,
  housesOf,
  LANE_KIND,
  rectOf,
  roadsOf,
  SQUARE,
  whoseOf,
} from '../build/index.ts';
import { addEntity, tableOf } from '../entity/index.ts';
import type { Schemas } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';

export const STREET_TABLES: Schemas = {
  /** A named road: its `road` row, the name and the line that gave it. */
  street: { road: 'entity', name: 'text', line: 'event' },
};

/** The name of road row `road`, if it has one. */
export const streetName = (world: WorldState, road: number): string | undefined =>
  tableOf(world, 'street').find((s) => s['road'] === road)?.['name'] as string | undefined;

/** Every named road, in the order named. */
export const streetsOf = (world: WorldState): EntityRow[] => tableOf(world, 'street');

const HIGH = 'high';

/** Tiles from tile index `i` to the nearest tile of a rect (0 inside it). */
function toRect(w: number, i: number, r: { x: number; y: number; w: number; h: number }): number {
  const x = i % w;
  const y = Math.floor(i / w);
  const dx = Math.max(0, r.x - x, x - (r.x + r.w - 1));
  const dy = Math.max(0, r.y - y, y - (r.y + r.h - 1));
  return Math.max(dx, dy);
}

const toSpot = (w: number, i: number, x: number, y: number): number =>
  Math.max(Math.abs((i % w) - x), Math.abs(Math.floor(i / w) - y));

/** Built homes within `near` of a road, earliest moved into first. */
function homesOn(world: WorldState, tiles: readonly number[], near: number): EntityRow[] {
  const w = world.map.width;
  return housesOf(world)
    .filter((h) => !h['of'] && h['owner'] && h['state'] === 'built' && !h['hall'] && !h['inn'])
    .filter((h) => tiles.some((i) => toRect(w, i, rectOf(h)) <= near))
    .sort((a, b) => ((a['built'] as number) || 0) - ((b['built'] as number) || 0) || a.id - b.id);
}

/** The name a road takes, what it is by, and the lines behind it; none while no home is on it. */
function nameFor(
  ctx: SystemContext,
  road: EntityRow,
  used: Set<string>,
): { name: string; by: string; cites: number[] } | undefined {
  const { world, content } = ctx;
  const s = content.town.streets;
  const tiles = road['tiles'] as number[];
  const homes = homesOn(world, tiles, s.near);
  if (!homes.length) return undefined;
  const cites = [(road['laid'] || road['line']) as number, homes[0]!['built'] as number];
  if (road['kind'] === HIGH)
    return used.has(s.high) ? undefined : { name: s.high, by: 'the green', cites };
  // A name already given goes to a second way as "Back ...", once.
  const free = (name: string): string | undefined =>
    [name, s.back.replace('{name}', name)].find((n) => !used.has(n));
  const w = world.map.width;
  const pieces = furnitureOf(world).filter((f) => f['z'] === 0 && f['state'] === 'built');
  for (const by of s.by) {
    const name = free(by.name);
    if (!name) continue;
    const piece = pieces.find(
      (f) =>
        f['kind'] === by.kind &&
        tiles.some((i) => toSpot(w, i, f['x'] as number, f['y'] as number) <= s.near),
    );
    if (piece) return { name, by: by.what, cites: [...cites, piece['line'] as number] };
  }
  for (const h of homes) {
    const whose = whoseOf(world, [h['owner'] as number]);
    const name = free(s.household.replace('{name}', whose.replace(/'s$/, '')));
    if (name) return { name, by: s.home.replace('{whose}', whose), cites };
  }
  return undefined;
}

/** Daily: each long enough road with a home on it and no name takes one, one line each. */
export function nameStreets(ctx: SystemContext): void {
  const { world, content } = ctx;
  const s = content.town.streets;
  const named = tableOf(world, 'street');
  const used = new Set(named.map((r) => r['name'] as string));
  for (const road of roadsOf(world)) {
    if (road['state'] === 'next' || named.some((r) => r['road'] === road.id)) continue;
    const kind = road['kind'] as string;
    // The square and the cart yard are the market's ground, not streets (6D review).
    if (kind === SQUARE || kind === CART_YARD) continue;
    if (!kind && (road['tiles'] as number[]).length < s.least) continue;
    const got = nameFor(ctx, road, used);
    if (!got) continue;
    const way = kind === LANE_KIND ? 'lane' : kind === HIGH ? 'street' : 'road';
    const line = ctx.emit('town.streetNamed', {
      causes: got.cites.filter((l) => l > 0),
      data: { way, by: got.by, name: got.name },
    });
    addEntity(world, 'street', { road: road.id, name: got.name, line });
    used.add(got.name);
  }
}
