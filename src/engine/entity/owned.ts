// Items by who carries them and whose they are (speed pass, V-425): loads, packs, stashes, worn
// clothes and held tools are asked for one person at a time many times a minute, and nearly every
// item lies on the ground and is nobody's. Unlike a row's person, an item's `holder` and `owner`
// change, so every write to either goes through `moveItem`, which `byperson.test.ts` holds the source
// to. Kept beside the world, never in it.
import type { EntityRow, WorldState } from '../core/index.ts';
import { rowsVersion } from './tables.ts';

type Lists = Map<unknown, EntityRow[]>;
interface Kept {
  added: number;
  moved: number;
  holder: Lists;
  owner: Lists;
}
const kept = new WeakMap<readonly EntityRow[], Kept>();
const NONE: readonly EntityRow[] = [];
/** How many times any item changed hands, in any world: one more only means working it out again. */
let moves = 0;

/** Sets fields of an item, its `holder` and `owner` among them, and returns it. */
export function moveItem(item: EntityRow, fields: Readonly<Record<string, unknown>>): EntityRow {
  moves += 1;
  return Object.assign(item, fields);
}

function put(lists: Lists, who: unknown, item: EntityRow): void {
  if (!who) return;
  const list = lists.get(who);
  if (list) list.push(item);
  else lists.set(who, [item]);
}

function itemsWith(world: WorldState, field: 'holder' | 'owner', person: number) {
  const rows = world.entities['item'];
  if (!rows) return NONE;
  let at = kept.get(rows);
  const added = rowsVersion(rows);
  if (at?.added !== added || at.moved !== moves) {
    at = { added, moved: moves, holder: new Map(), owner: new Map() };
    for (const i of rows) {
      put(at.holder, i['holder'], i);
      put(at.owner, i['owner'], i);
    }
    kept.set(rows, at);
  }
  return at[field].get(person) ?? NONE;
}

/** The items `person` carries or wears, in table order. The list is never changed after it is
 * handed out. */
export const heldItems = (world: WorldState, person: number): readonly EntityRow[] =>
  itemsWith(world, 'holder', person);

/** The items that are `person`'s, wherever they lie, in table order. */
export const ownItems = (world: WorldState, person: number): readonly EntityRow[] =>
  itemsWith(world, 'owner', person);
