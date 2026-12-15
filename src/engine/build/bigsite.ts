// A big work on the ground (6U Slice 7, V-288 q3, q4, q6). The bigwork module chooses the work and
// asks for it here: `siteWork` finds its footprint by what it serves (the house siting rules,
// either way round, never on a site sent back); `planStage` lays a stage's part on every tile of it,
// each a plan row whose `house` is the work's id, in the stage's most plentiful material, so builders take them up as any plan, ranked by
// the Big work row (lanes.ts `planRank`). A stage lays its part over the last one's, tile by tile:
// the last part stays on the map until the new one is built over it. `stopWork` ends the plans
// left (a ruin, or a site sent back): what was brought is laid on the ground, and a tile already
// built keeps its last stage's part. A ruin chosen again plans its stage anew over what stands.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { layItem, raiseStock } from '../goods/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { partOf, planAt, plansOf, refundOf } from './plans.ts';
import { siteFor, withinReach, type Rect, type Site } from './site.ts';

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The best site for a footprint of `size` by `anchor` (as a house is sited by the green), tried
 * either way round, never over `avoid` (a site sent back), only where `keep` holds if given (the
 * stone circle: beside its aura spot); undefined with no ground. */
export function siteWork(
  world: WorldState,
  content: EngineContent,
  anchor: Spot,
  size: { w: number; h: number },
  avoid?: Rect,
  keep?: (r: Rect) => boolean,
): Site | undefined {
  const fit =
    avoid || keep
      ? (r: Rect, door: Spot) =>
          (avoid && overlaps(r, avoid)) || (keep && !keep(r)) ? undefined : { door, score: 0 }
      : undefined;
  for (const s of [size, { w: size.h, h: size.w }]) {
    const site = siteFor(world, content, anchor, s, undefined, undefined, undefined, [], fit);
    if (site) return site;
  }
  return undefined;
}

/** The plan rows of work `owner`. */
export const workRows = (world: WorldState, owner: number): EntityRow[] =>
  plansOf(world).filter((p) => p['house'] === owner);

/** Of a stage's `parts`, the one whose material the colony has most of within reach (as a house's
 * wall, `chooseHouse`), ties in content order. */
export function plentiful(world: WorldState, content: EngineContent, parts: readonly string[]) {
  const have = (id: string) => withinReach(world, content, partOf(content, id)!.material, true);
  return parts.reduce((best, id) => (have(id) > have(best) ? id : best));
}

/** The tiles of `r`, row by row. */
const rectTiles = (width: number, r: Rect): number[] =>
  Array.from(
    { length: r.w * r.h },
    (_, k) => (r.y + Math.floor(k / r.w)) * width + r.x + (k % r.w),
  );

/** Lays stage part `part` on every tile of `where` (a footprint, or tiles: a turned river's bed,
 * dam or sluices, 6F Slice 7) for work `owner` under `line`: a new plan on a
 * bare tile (a tree on it marked to fell), the next part over a tile built in the last stage;
 * tiles another plan holds are left out. Raises the stock level of the part's materials. */
export function planStage(
  ctx: SystemContext,
  owner: number,
  where: Rect | readonly number[],
  part: string,
  line: number,
  name: string,
): void {
  const { world, content } = ctx;
  const map = world.map;
  const fresh = { part, have: 0, also: 0, work: -1, state: 'plan', line, done: 0, waited: 0 };
  const tiles = Array.isArray(where) ? where : rectTiles(map.width, where as Rect);
  for (const i of tiles) {
    const [x, y] = [i % map.width, Math.floor(i / map.width)];
    const p = planAt(world, x, y);
    if (!p) {
      addEntity(world, 'plan', { ...fresh, x, y, z: 0, shut: 0, held: 0, house: owner });
      const f = map.features[y * map.width + x]!;
      const kind = f ? content.features[f - 1]!.kind : '';
      if (kind === 'tree' || kind === 'log') addEntity(world, 'mark', { x, y, line, house: owner });
    } else if (p['house'] === owner && p['state'] === 'built' && p['part'] !== part)
      Object.assign(p, fresh, { shut: 0, held: 0 });
  }
  const def = partOf(content, part);
  for (const good of [def?.material, def?.also?.material])
    if (good) raiseStock(ctx, good, name, line);
}

/** Ends work `owner`'s plans not built, under `cause`: what was brought for each is laid on its
 * tile; a tile whose last stage's part `last` stands keeps it as built, else the plan goes. Its
 * trees still marked to fell are left standing. */
export function stopWork(ctx: SystemContext, owner: number, last: string, cause: number): void {
  const { world, content } = ctx;
  const lastAt = last ? content.buildings.parts.findIndex((p) => p.id === last) + 1 : -1;
  const w = world.map.width;
  for (const p of workRows(world, owner).filter((r) => r['state'] !== 'built')) {
    const [x, y] = [p['x'] as number, p['y'] as number];
    for (const r of refundOf(content, p))
      if (r.count > 0) layItem(world, { kind: r.kind, count: r.count, x, y, z: 0, made: cause });
    if (world.map.built[y * w + x] === lastAt)
      Object.assign(p, { part: last, state: 'built', have: 0, also: 0, work: 0, done: cause });
    else removeEntity(world, 'plan', p.id);
  }
  for (const m of [...(world.entities['mark'] ?? [])])
    if (m['house'] === owner) removeEntity(world, 'mark', m.id);
}
