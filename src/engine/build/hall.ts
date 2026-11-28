// The hall's floor (6D Slice 3, V-248): the tiles inside the hall and the rooms it has added, one
// grown-up a tile at a moot. Read by colony (how many it holds) and people (where to stand).
import type { EngineContent, WorldState } from '../core/index.ts';
import type { Spot } from '../paths/index.ts';
import { hallOf } from './homes.ts';
import { roomAt } from './rooms.ts';
import { housesOf, outsideOf, rectOf } from './site.ts';

/** The tiles inside the hall and its added rooms, in order; none before there is a hall. */
export function hallTiles(world: WorldState, content: EngineContent): number[] {
  const hall = hallOf(world);
  if (!hall) return [];
  const out = new Set<number>();
  for (const h of housesOf(world)) {
    if (h['state'] !== 'built' || (h.id !== hall.id && h['of'] !== hall.id)) continue;
    const r = rectOf(h);
    for (const t of roomAt(world, content, r.x + 1, r.y + 1)?.tiles ?? []) out.add(t);
  }
  return [...out].sort((a, b) => a - b);
}

/** The tile just outside the hall's door, where those it cannot hold stand. */
export function hallDoorstep(world: WorldState): Spot | undefined {
  const hall = hallOf(world);
  if (!hall) return undefined;
  const door = hall['door'] as number;
  const w = world.map.width;
  return outsideOf(rectOf(hall), { x: door % w, y: Math.floor(door / w), z: 0 });
}
