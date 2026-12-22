// Arms held (P8 Slice 2 part 2, V-376 q4): a bow, arrows and armour made for one person are theirs
// (owner, state `held`, on no tile, as a tool is). Which items are arms is content fight.json:
// `bows`, their `arrows` and `armour`. Read by the fight (who is armed, the armour on) and by the
// arms trades (what someone still lacks).
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { itemsByKind, takeFrom } from './stacks.ts';
import { removeEntity } from '../entity/index.ts';
import { HELD } from './tools.ts';

/** The items of `kind` `person` holds. */
export function armsHeld(world: WorldState, person: number, kind: string): EntityRow[] {
  return (itemsByKind(world).get(kind) ?? []).filter(
    (i) => i['owner'] === person && i['state'] === 'held',
  );
}

/** How many of `kind` `person` holds (arrows count each). */
export const heldCount = (world: WorldState, person: number, kind: string): number =>
  armsHeld(world, person, kind).reduce((n, i) => n + ((i['count'] as number) || 1), 0);

/** The arrow kind `person` would shoot now: their bow's best arrow they hold; undefined with no
 * bow or no arrows. */
export function arrowFor(
  world: WorldState,
  content: EngineContent,
  person: number,
): string | undefined {
  for (const bow of content.fight.bows) {
    if (!armsHeld(world, person, bow.item).length) continue;
    const arrow = bow.arrows.find((a) => heldCount(world, person, a) > 0);
    if (arrow) return arrow;
  }
  return undefined;
}

/** Arrows `person` holds for their bow, of every kind. */
export function arrowsHeld(world: WorldState, content: EngineContent, person: number): number {
  const kinds = new Set(content.fight.bows.flatMap((b) => b.arrows));
  return [...kinds].reduce((n, k) => n + heldCount(world, person, k), 0);
}

/** Uses up one arrow of `kind` `person` holds; false when they hold none. */
export function useArrow(world: WorldState, person: number, kind: string): boolean {
  const stack = armsHeld(world, person, kind).find((i) => ((i['count'] as number) || 0) > 0);
  if (!stack) return false;
  takeFrom(world, stack, 1);
  return true;
}

/** Gives a made item to `person`: held by them, on no tile; arrows join a stack they hold. */
export function giveArms(world: WorldState, item: EntityRow, person: number): void {
  const kind = item['kind'] as string;
  const stack = armsHeld(world, person, kind).find((i) => i !== item);
  if (stack && (item['count'] as number) > 1) {
    stack['count'] = (stack['count'] as number) + (item['count'] as number);
    removeEntity(world, 'item', item.id);
    return;
  }
  Object.assign(item, { owner: person, state: 'held', holder: 0, ...HELD });
}

/** Arms set on a weapon rack (P8 Slice 3 part 3, V-386) lie on its tile in this state: nobody's,
 * not a free tool (arms are no hauled kind), until a militia member takes them up at the bell. */
export const RACKED = 'racked';

/** The rack good (fight.json `defence.rack.goods`: spears, bows...) an item kind counts towards. */
export const rackGoodOf = (content: EngineContent, kind: string) =>
  content.fight.defence.rack.goods.find((g) => g.items.includes(kind));

/** The racked items of rack good `good`, on any rack; with `at`, only those on that tile. */
export function rackedOf(
  world: WorldState,
  content: EngineContent,
  good: string,
  at?: { x: number; y: number },
): EntityRow[] {
  const kinds = content.fight.defence.rack.goods.find((g) => g.good === good)?.items;
  const by = itemsByKind(world);
  return (kinds ?? [])
    .flatMap((k) => by.get(k) ?? [])
    .filter((i) => i['state'] === RACKED && (!at || (i['x'] === at.x && i['y'] === at.y)));
}

/** How many of rack good `good` the racks hold (arrows count each). */
export const rackedCount = (world: WorldState, content: EngineContent, good: string): number =>
  rackedOf(world, content, good).reduce((n, i) => n + ((i['count'] as number) || 1), 0);
