// Free stacks in the store, counted and taken by item kind (6C's lord's men, 6D's carts): a stack
// lying in the home store or a built store, carried by nobody and in no state (laid, worn, set
// apart for an ask).
import type { EntityRow, WorldState } from '../core/index.ts';
import { inStore } from './store.ts';
import { itemsOf, takeFrom } from './stacks.ts';

const free = (world: WorldState, i: EntityRow): boolean =>
  !i['holder'] &&
  !i['state'] &&
  inStore(world, i['x'] as number, i['y'] as number, i['z'] as number);

/** How many of each kind in `kinds` lie free in the store. */
export function storeCounts(world: WorldState, kinds: readonly string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const i of itemsOf(world)) {
    const kind = i['kind'] as string;
    if (!kinds.includes(kind) || !free(world, i)) continue;
    out.set(kind, (out.get(kind) ?? 0) + (i['count'] as number));
  }
  return out;
}

/** Takes up to `n` of `kind` from the store's free stacks; how many were taken. */
export function fromStore(world: WorldState, kind: string, n: number): number {
  let got = 0;
  for (const i of [...itemsOf(world)]) {
    if (got >= n) break;
    if (i['kind'] !== kind || !free(world, i)) continue;
    got += takeFrom(world, i, n - got);
  }
  return got;
}
