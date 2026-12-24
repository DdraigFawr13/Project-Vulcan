// Rows by the person they are about (speed pass, V-425): needs, skills, memories, wounds and answers
// are asked for one person at a time many times a minute, so each table keeps its rows by
// a field that never changes once a row is added. Kept beside the world, never in it: saves and
// digests are untouched. `addEntity` and `removeEntity` keep it up to date; a table replaced by a new
// array, or changed behind their backs (its length says so), is worked out afresh.
import type { EntityRow, WorldState } from '../core/index.ts';

type Lists = Map<unknown, readonly EntityRow[]>;
/** The fields a table can be asked by. A row's value in one is set when it is added and never
 * written again; `byperson.test.ts` holds the source to that. */
export type FixedField = 'person' | 'story' | 'kind' | 'house' | 'skill';

interface Kept {
  length: number;
  by: Map<FixedField, Lists>;
}
const kept = new WeakMap<readonly EntityRow[], Kept>();
const NONE: readonly EntityRow[] = [];

function listed(rows: readonly EntityRow[], field: FixedField): Lists {
  const lists = new Map<unknown, EntityRow[]>();
  for (const row of rows) {
    const list = lists.get(row[field]);
    if (list) list.push(row);
    else lists.set(row[field], [row]);
  }
  return lists;
}

/** `kind`'s rows whose `field` is `value`, in table order: what filtering the table gives. The list
 * is never changed after it is handed out, so a loop may add or remove rows as it goes. */
export function rowsBy(
  world: WorldState,
  kind: string,
  field: FixedField,
  value: unknown,
): readonly EntityRow[] {
  const rows = world.entities[kind];
  if (!rows) return NONE;
  let at = kept.get(rows);
  if (at?.length !== rows.length) kept.set(rows, (at = { length: rows.length, by: new Map() }));
  let lists = at.by.get(field);
  if (!lists) at.by.set(field, (lists = listed(rows, field)));
  return lists.get(value) ?? NONE;
}

/** `kind`'s rows about one person. */
export const ofPerson = (world: WorldState, kind: string, person: unknown): readonly EntityRow[] =>
  rowsBy(world, kind, 'person', person);

/** The `kind` rows (items, furniture) of one kind of thing. */
export const ofKind = (
  world: WorldState,
  kind: 'item' | 'furniture',
  what: unknown,
): readonly EntityRow[] => rowsBy(world, kind, 'kind', what);

/** The `kind` rows of any of `kinds`, in table order (ids only grow, so by id). */
export function ofKinds(
  world: WorldState,
  kind: 'item' | 'furniture',
  kinds: readonly string[],
): readonly EntityRow[] {
  const lists = kinds.map((k) => ofKind(world, kind, k)).filter((l) => l.length > 0);
  if (lists.length < 2) return lists[0] ?? NONE;
  return lists.flat().sort((a, b) => a.id - b.id);
}

/** Told by `addEntity` after `row` joined the end of `rows`. */
export function rowAdded(rows: readonly EntityRow[], row: EntityRow): void {
  const at = kept.get(rows);
  if (!at) return;
  at.length += 1;
  for (const [field, lists] of at.by)
    lists.set(row[field], [...(lists.get(row[field]) ?? NONE), row]);
}

/** Told by `removeEntity` after `row` left `rows`. */
export function rowRemoved(rows: readonly EntityRow[], row: EntityRow): void {
  const at = kept.get(rows);
  if (!at) return;
  at.length -= 1;
  for (const [field, lists] of at.by)
    lists.set(
      row[field],
      (lists.get(row[field]) ?? NONE).filter((r) => r !== row),
    );
}

/** The tables whose kept lists no longer read as filtering them would, as `table.field`: none,
 * unless a row's field was written after it was added. For tests: it reads every row. */
export function keptApart(world: WorldState): string[] {
  return Object.entries(world.entities).flatMap(([kind, rows]) =>
    [...(kept.get(rows)?.by ?? [])].flatMap(([field, lists]) => {
      const now = listed(rows, field);
      const same = (value: unknown) => {
        const [a, b] = [lists.get(value) ?? NONE, now.get(value) ?? NONE];
        return a.length === b.length && a.every((r, i) => r === b[i]);
      };
      return [...new Set([...lists.keys(), ...now.keys()])].every(same) ? [] : [`${kind}.${field}`];
    }),
  );
}
