// The Stock sheet's arms rows (P8 Slice 3 part 3, V-386): what the weapon racks hold against each
// level, and where the racks stand. Pure reads of the engine's answers (GAME-02).
import { content } from '../content/index.ts';
import { piecesOf, rackedCount, rackWhere, type WorldState } from '../engine/index.ts';

/** Whether `good` is one the racks keep. */
export const isRackGood = (good: string): boolean =>
  content.fight.defence.rack.goods.some((g) => g.good === good);

/** How many of a rack good the racks hold. */
export const rackHave = (world: WorldState, good: string): number =>
  rackedCount(world, content, good);

/** "Racks stand in the hall and in the tavern, the safe place." or that none stands yet. */
export function rackNote(world: WorldState): string {
  const where = piecesOf(world, content.fight.defence.rack.piece)
    .map((f) => rackWhere(world, content, f))
    .filter((w, n, all) => w && all.indexOf(w) === n);
  if (!where.length)
    return 'No rack stands yet: Defences, under Building, asks for one once a Militia law stands and a level here is above None.';
  return `Racks stand ${where.join(' and ')}.`;
}
