// Homes cut into the rock (6F Slice 6, V-295 q4): under a land law that allows `rock` (Bend it,
// V-291), a household of a people who live so (`buildings.roofs.rock.peoples`: the Dvergar, Cewri
// and Redcap) wanting a home cuts it into a free deep face inside the town ring before any house
// is sited for them. The home is a house row like any other, of the smallest size that sleeps
// them, with no walls or roof to raise: the rock is both (its `roof` is `rock`). Miners cut it
// out (land `cellar.ts`); then builders hang its door, and it is built.
import type { EngineContent, EntityRow, SizeDef, WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { raiseStock } from '../goods/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { houseAt } from './beds.ts';
import { dirFrom, placeHouse, wantOf } from './houses.ts';
import { landAllows, landSetting } from './landlaw.ts';
import { partOf } from './plans.ts';
import { ringOf } from './ring.ts';
import { cutting, faceRoom, planCut } from './rockcut.ts';
import { housesOf } from './site.ts';

/** Whether a household whose first is `p` cuts its home into the rock: their people live so and
 * the land law allows it. */
export function cutsHome(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const def = content.buildings.roofs.rock;
  // A household whose rock home was left or sent back builds a house instead.
  const left = housesOf(world).some(
    (h) => h['owner'] === p.id && h['roof'] === def.roof && h['state'] === 'sent',
  );
  return (
    !left && def.peoples.includes(p['culture'] as string) && landAllows(world, content, 'rock')
  );
}

/** A home of `size` for household `ids` cut into a deep face inside the ring, with the home line
 * (`build.homeSited`, citing `wants` and the land law) and its cut: `planned`, `wait` while
 * another room is being cut (the household waits for it), or undefined with no face free. */
export function planRockHome(
  ctx: SystemContext,
  green: Spot,
  ids: readonly number[],
  size: SizeDef,
  wants: readonly number[],
  whose: string,
): 'planned' | 'wait' | undefined {
  const { world, content } = ctx;
  const ring = ringOf(world, content);
  const inRing = (r: { x: number; y: number; w: number; h: number }) =>
    Math.max(
      Math.abs(r.x - green.x),
      Math.abs(r.y - green.y),
      Math.abs(r.x + r.w - 1 - green.x),
      Math.abs(r.y + r.h - 1 - green.y),
    ) <= ring;
  const site = faceRoom(world, content, green, ring, [size.w, size.h], inRing);
  if (!site) return undefined;
  if (cutting(world)) return 'wait';
  const p = (world.entities['person'] ?? []).find((q) => q.id === ids[0]);
  const people = content.cultures.find((c) => c.id === p?.['culture'])?.name ?? 'hill folk';
  const def = content.buildings.roofs.rock;
  const why = def.why.replace('{people}', people);
  const want = wantOf(world, content);
  const law = landSetting(world, content)?.line ?? 0;
  const line = ctx.emit('build.homeSited', {
    causes: [...wants, want.line ?? 0, law].filter((l) => l > 0),
    actors: [...ids],
    data: { whose, size: size.name, dir: dirFrom(green, site), why },
  });
  const wall = partOf(content, content.buildings.house.walls[0]!)!;
  const door = site.mouth;
  const id = placeHouse(ctx, { ...site, door, rise: 0, trees: [] }, size, wall, line, {
    why,
    owner: ids[0]!,
    skip: () => true,
  });
  Object.assign(
    housesOf(world).find((h) => h.id === id)!,
    { roof: def.roof, roofed: world.tick },
  );
  planCut(world, site, 'home', id, line);
  return 'planned';
}

/** A home cut into the rock is dug out (cut row `c`): its door is planned in the mouth, under the
 * home's line, and once it hangs the home is built (grow.ts). */
export function finishRockHome(ctx: SystemContext, c: EntityRow): void {
  const { world, content } = ctx;
  const h = housesOf(world).find((r) => r.id === c['of']);
  if (!h || h['state'] !== 'plan') return;
  const mouth = c['mouth'] as number;
  const line = (c['dug'] as number) || (h['line'] as number);
  const door = partOf(content, content.buildings.house.door)!;
  addEntity(world, 'plan', {
    ...{ part: door.id, x: mouth % world.map.width, z: 0 },
    ...{ y: Math.floor(mouth / world.map.width), have: 0, also: 0, work: -1, state: 'plan' },
    ...{ house: h.id, line, done: 0, waited: 0, shut: 0, held: 0 },
  });
  raiseStock(ctx, door.material, door.name, line);
}

/** Whether surface tile (x, y) lies inside a built home cut into the rock (warmth, light). */
export function inRockHome(world: WorldState, content: EngineContent, x: number, y: number) {
  // Only a cut stone floor can be (cheap: this is asked for every warmth).
  const kind = content.terrain.kinds[world.map.tiles[y * world.map.width + x]!];
  if (kind?.id !== content.work.mine.floors.stone) return false;
  const h = houseAt(world, x, y);
  return !!h && h['state'] === 'built' && h['roof'] === content.buildings.roofs.rock.roof;
}
