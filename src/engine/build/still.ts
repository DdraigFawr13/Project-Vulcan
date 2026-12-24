// The still (P7 Slice 6, V-343 defaults): wanted once someone who could work it lives in the
// valley and none stands or is planned: a taught Gifted of one of cunning.json `still.schools`, or
// a hedge-witch who stayed. Pure reads of the gift table (build imports nothing of gift); carpentry
// makes it of wood and a pot (buildings.json `still`), against a wall of the maker's own room,
// else the largest room.
import { ofKind } from '../entity/index.ts';
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { bedOwnedBy } from './furniture.ts';
import { roomsOf, siteFor, type Want } from './wants.ts';

/** Someone alive and grown enough to be taught who could work a still, if any. */
function makerOf(world: WorldState, content: EngineContent): EntityRow | undefined {
  const def = content.cunning.still;
  const people = new Map((world.entities['person'] ?? []).map((p) => [p.id, p]));
  for (const g of world.entities['gift'] ?? []) {
    const p = people.get(g['person'] as number);
    if (!p || p['status'] !== 'alive' || !g['taught']) continue;
    const witch = p['master'] === content.gift.witch.noun && !((p['guest'] as number) > 0);
    if (witch || def.schools.includes(g['school'] as string)) return p;
  }
  return undefined;
}

/** Where a still would go, when one is wanted. */
export function stillWant(world: WorldState, content: EngineContent): Want | undefined {
  const piece = content.cunning.still.piece;
  if (ofKind(world, 'furniture', piece).length > 0) return undefined;
  const maker = makerOf(world, content);
  if (!maker) return undefined;
  const bed = bedOwnedBy(world, maker.id);
  const w = world.map.width;
  const mine = (tiles: readonly number[]) =>
    !!bed && tiles.includes((bed['y'] as number) * w + (bed['x'] as number));
  const rooms = roomsOf(world, content).sort(
    (a, b) =>
      +mine(b.room.tiles) - +mine(a.room.tiles) || b.room.tiles.length - a.room.tiles.length,
  );
  const why = (content.cunning.still.words['want'] ?? '').replace('{name}', `${maker['name']}`);
  for (const rr of rooms) {
    const at = siteFor(world, content, rr, piece);
    if (at) return { kind: piece, rr, at, have: 0, need: 1, why };
  }
  return undefined;
}
