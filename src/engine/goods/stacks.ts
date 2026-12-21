// Items as stacks on tiles (P2.2): a kind, a count, a quality, where it lies (or who carries
// it) and the ledger line that made or brought it. One stack of a kind and quality a tile, up to
// the kind's stack size (life.json `stacks`); an item used up is removed (entity MODULE.md).
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { addEntity, removeEntity, rowsVersion, type Schemas } from '../entity/index.ts';
import { noteUse } from './trips.ts';

export const GOODS_TABLES: Schemas = {
  item: {
    /** An items.json id. */
    kind: 'text',
    count: 'count',
    /** `plain` for raw things; made things get a grade once crafting arrives. */
    quality: 'text',
    x: 'int',
    y: 'int',
    z: 'int',
    /** The person carrying it (0 when it lies on the ground), or whose it is, for a bedroll. */
    holder: 'entity',
    owner: 'entity',
    /** `laid` for a bedroll laid out to sleep on, `worn` for clothes on their owner, else ''. */
    state: 'text',
    /** Hours of wear left in a garment (clothes.json), else 0. */
    wear: 'count',
    /** The line that made or brought it, for "why?". */
    made: 'event',
    /** Where it came from (Bundle 3, P4.6): a compact JSON list of steps, '' for none. */
    trail: 'text',
    /** A tool in use (Bundle 3, V-088): `owner` has it, `state` `held`, it lies on no tile (x, y
     * -1); `wear` is the work minutes left in it and `worked` the minutes it has been used. */
    worked: 'count',
    /** The `tool.worn` line once a held tool is worn and asks for a better one (P4.9), else 0. */
    worn: 'event',
    /** Food's spoiling carried over to tomorrow, in millionths of one (keep spoil.ts, P5.12). */
    rot: 'count',
    /** The smith who made a tool knowing steel (6C Slice 5, V-219): it wears half as fast; else 0. */
    steel: 'entity',
    /** Dry days still needed after rain wet it (keep `wet.ts`, P8 Slice 1); 0 for dry. */
    wet: 'count',
  },
};

export const itemsOf = (world: WorldState): EntityRow[] => world.entities['item'] ?? [];

/** The items by kind, each kind's in table order; worked out again only once an item is added or
 * removed (an item's kind never changes). */
const byKind = new WeakMap<readonly EntityRow[], { v: number; by: Map<string, EntityRow[]> }>();
export function itemsByKind(world: WorldState): ReadonlyMap<string, readonly EntityRow[]> {
  const rows = itemsOf(world);
  const v = rowsVersion(rows);
  let kept = byKind.get(rows);
  if (kept?.v !== v) {
    const by = new Map<string, EntityRow[]>();
    for (const i of rows) {
      const list = by.get(i['kind'] as string);
      if (list) list.push(i);
      else by.set(i['kind'] as string, [i]);
    }
    byKind.set(rows, (kept = { v, by }));
  }
  return kept.by;
}

type ItemDef = EngineContent['items'][number];
const defsBy = new WeakMap<readonly ItemDef[], Map<string, ItemDef>>();

/** The items.json entry of `kind` (the first with that id), looked up by id instead of a search
 * of the list: items are read many times a minute. */
export function itemDef(content: EngineContent, kind: unknown): ItemDef | undefined {
  let by = defsBy.get(content.items);
  if (!by) {
    by = new Map();
    for (const d of content.items) if (!by.has(d.id)) by.set(d.id, d);
    defsBy.set(content.items, by);
  }
  return by.get(kind as string);
}

/** A tool never stacks: each has its own wear, quality and trail. */
export const stackSize = (content: EngineContent, kind: string): number =>
  itemDef(content, kind)?.tool
    ? 1
    : (content.life.stacks[kind] ?? content.life.stacks['default'] ?? 25);

/** The stacks lying on a tile (not carried). */
export const itemsAt = (world: WorldState, x: number, y: number, z: number): EntityRow[] =>
  itemsOf(world).filter((i) => i['x'] === x && i['y'] === y && i['z'] === z && !i['holder']);

/** Lays `count` of a kind on a tile as one new stack. */
export function layItem(
  world: WorldState,
  fields: { kind: string; count: number; x: number; y: number; z: number; made: number },
  extra: {
    owner?: number;
    state?: string;
    wear?: number;
    steel?: number;
    quality?: string;
    trail?: string;
    wet?: number;
  } = {},
): number {
  return addEntity(world, 'item', {
    ...fields,
    quality: extra.quality ?? 'plain',
    holder: 0,
    owner: extra.owner ?? 0,
    state: extra.state ?? '',
    wear: extra.wear ?? 0,
    trail: extra.trail ?? '',
    worked: 0,
    worn: 0,
    rot: 0,
    steel: extra.steel ?? 0,
    wet: extra.wet ?? 0,
  });
}

/** What `person` is carrying to put down somewhere: the item they hold, not the clothes they wear. */
const NOT_LOADS = new Set(['worn', 'hid', 'hoard']);
export const loadOf = (world: WorldState, person: number): EntityRow | undefined =>
  itemsOf(world).find((i) => i['holder'] === person && !NOT_LOADS.has(i['state'] as string));

/** Takes up to `count` from a stack; the stack goes when emptied. Returns how many were taken. A
 * carried load used up by someone not hauling it is a trip's end (trips.ts). */
export function takeFrom(world: WorldState, item: EntityRow, count: number): number {
  const took = Math.min(count, item['count'] as number);
  if (took > 0 && item['holder']) noteUse(world, item);
  item['count'] = (item['count'] as number) - took;
  if (item['count'] === 0) removeEntity(world, 'item', item.id);
  return took;
}
