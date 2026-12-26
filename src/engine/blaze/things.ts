// What can burn (V-383 q2): thatched roofs, walls of timber or wattle, hay ricks and woodpiles,
// each with its row in the fire table; never fields or woods. Also today's weather for that table.
import type { BurnsDef, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { tableOf } from '../entity/index.ts';
import {
  houseCalled,
  housesOf,
  livePastures,
  mainOf,
  planPart,
  plansFor,
  rectOf,
  type Rect,
} from '../build/index.ts';
import { depotsOf, itemsOf } from '../goods/index.ts';

export type What = 'roof' | 'walls' | 'rick' | 'pile';

export interface Thing extends Rect {
  what: What;
  /** The row it is: a house row, a pasture, a store. */
  ref: number;
  /** Its row of the fire table (blaze.json `things`). */
  burn: string;
}

/** The standing wall and door plans of house row `id` that a fire takes. */
export const burnableParts = (world: WorldState, content: EngineContent, id: number): EntityRow[] =>
  plansFor(world, id).filter((p) => {
    const part = planPart(content, p);
    return (
      p['state'] === 'built' &&
      p['z'] === 0 &&
      (part.kind === 'wall' || part.kind === 'door') &&
      !!content.blaze.walls[part.material]
    );
  });

/** What house row `h`'s walls burn as, or undefined for stone and brick. */
function wallsBurn(world: WorldState, content: EngineContent, h: EntityRow): string | undefined {
  const wall = burnableParts(world, content, h.id).find(
    (p) => planPart(content, p).kind === 'wall',
  );
  return wall && content.blaze.walls[planPart(content, wall).material];
}

/** Whether anything lies in `r` that would burn as wood. */
const woodIn = (world: WorldState, r: Rect, kinds: readonly string[]): boolean =>
  itemsOf(world).some(
    (i) =>
      !i['holder'] &&
      i['z'] === 0 &&
      kinds.includes(i['kind'] as string) &&
      (i['x'] as number) >= r.x &&
      (i['x'] as number) < r.x + r.w &&
      (i['y'] as number) >= r.y &&
      (i['y'] as number) < r.y + r.h,
  );

/** The goods a woodpile holds. */
export const pileGoods = (content: EngineContent): readonly string[] =>
  content.buildings.stores.kinds.find((k) => k.id === content.blaze.pile.store)?.goods ?? [];

/** Everything standing now that a fire could take. */
export function thingsNow(world: WorldState, content: EngineContent): Thing[] {
  const out: Thing[] = [];
  for (const h of housesOf(world)) {
    if (h['state'] !== 'built') continue;
    if (h['roof'] === 'thatch') out.push({ ...rectOf(h), what: 'roof', ref: h.id, burn: 'thatch' });
    const walls = wallsBurn(world, content, h);
    if (walls) out.push({ ...rectOf(h), what: 'walls', ref: h.id, burn: walls });
  }
  const width = world.map.width;
  for (const p of livePastures(world)) {
    const hay = tableOf(world, 'flock').find((f) => f['pasture'] === p.id)?.['hay'] as number;
    const at = p['rick'] as number;
    if (hay > 0)
      out.push({
        ...{ x: at % width, y: Math.floor(at / width), w: 1, h: 1 },
        ...{ what: 'rick', ref: p.id, burn: 'rick' },
      });
  }
  const goods = pileGoods(content);
  for (const d of depotsOf(world)) {
    if (d['state'] !== 'built' || d['store'] !== content.blaze.pile.store) continue;
    const r = rectOf(d);
    if (woodIn(world, r, goods)) out.push({ ...r, what: 'pile', ref: d.id, burn: 'pile' });
  }
  return out;
}

/** What a thing is called: "the thatch of Vigvald's cottage", "the hay rick". */
export function called(world: WorldState, content: EngineContent, t: EntityRow | Thing): string {
  const h = housesOf(world).find((r) => r.id === t['ref']);
  const house = h ? houseCalled({ world, content }, h) : '';
  return content.blaze.words[t['what'] as string]!.replace('{house}', house);
}

/** The house a thing belongs to (a room's house), or the thing's own row. */
export function placeOf(world: WorldState, t: EntityRow | Thing): number {
  const h = housesOf(world).find((r) => r.id === t['ref']);
  return h ? mainOf(world, h).id : (t['ref'] as number);
}

/** The fire table's weather now: snow lying, rain today, else dry. */
export function skyNow(world: WorldState, t: Rect): 'dry' | 'rain' | 'snow' {
  if (world.map.snowLie[t.y * world.map.width + t.x]) return 'snow';
  return world.systems['weather']?.['wet'] ? 'rain' : 'dry';
}

export const burnsOf = (content: EngineContent, burn: string): BurnsDef =>
  content.blaze.things[burn]!;
