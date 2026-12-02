// Who a person gives to and plays beside (6U Slice 2): their children, then those they are bonded
// to, closest first.
import type { EntityRow, WorldState } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { bondsOf, otherOf } from '../family/index.ts';

/** The ids of `p`'s living children, then their bonds, closest first. */
export function family(world: WorldState, p: EntityRow): number[] {
  const kids = alive(world)
    .filter((q) => q['mother'] === p.id || q['father'] === p.id)
    .map((q) => q.id);
  const bonds = bondsOf(world)
    .filter((b) => b['a'] === p.id || b['b'] === p.id)
    .sort((a, b) => (b['close'] as number) - (a['close'] as number) || a.id - b.id)
    .map((b) => otherOf(b, p.id));
  return [...new Set([...kids, ...bonds])];
}
