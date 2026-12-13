// Levelled plots (6F Slice 5, V-292 q3): when no ground near the green fits a house and the ring
// would widen, under a land law that allows `level` (Work it gently, Bend it) the builders level
// one rough plot inside the ring instead, once each time: the footprint nearest the green that
// only boulders spoil. Its `shape.level.part` parts (no material) go under the Building row; when
// all stand, the boulders are broken to stone, the hollows filled to the plot's middle height and
// the parts lifted (`build.plotLevelled`), so the next look finds the plot. Under Leave it be the
// ring widens as before, with a line naming the law.
import type { EntityRow, WorldState } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import { layItem } from '../goods/index.ts';
import { isKnown, raiseChunk, setBuilt } from '../map/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { layParts } from './fords.ts';
import { landAllows, landSetting } from './landlaw.ts';
import { plansOf } from './plans.ts';
import { greenOf, ringOf, widenRing } from './ring.ts';
import { chooseHouse, crowded, far, groundOf, tileFit, type Rect } from './site.ts';

export const levelsOf = (world: WorldState): EntityRow[] => world.entities['level'] ?? [];

const tiles = (r: Rect, width: number): number[] =>
  Array.from(
    { length: r.w * r.h },
    (_, k) => (r.y + Math.floor(k / r.w)) * width + r.x + (k % r.w),
  );

/** The boulder tiles of footprint `r` when boulders are all that spoil it, else undefined. */
function roughRect(ctx: SystemContext, r: Rect, ground: ReturnType<typeof groundOf>) {
  const { world, content } = ctx;
  const map = world.map;
  if (crowded(world, ground, r, [])) return undefined;
  const rocks: number[] = [];
  for (const i of tiles(r, map.width)) {
    const [x, y] = [i % map.width, Math.floor(i / map.width)];
    if (tileFit(world, content, x, y) !== 'no') continue;
    const f = map.features[i] ? content.features[map.features[i]! - 1] : undefined;
    const kind = content.terrain.kinds[map.tiles[i]!]!;
    const open = kind.buildable && !kind.water && !kind.solid && !map.built[i] && isKnown(map, i);
    if (f?.kind !== 'boulder' || !open || x < 1 || y < 1) return undefined;
    rocks.push(i);
  }
  return rocks.length ? rocks : undefined;
}

/** The rough plot nearest the green inside the ring, fewest boulders first among equals. */
function roughPlot(ctx: SystemContext): { r: Rect; rocks: number[] } | undefined {
  const { world, content } = ctx;
  const green = greenOf(world);
  const size = content.buildings.house.sizes[0]!;
  const ring = ringOf(world, content);
  const ground = groundOf(world);
  let best: { r: Rect; rocks: number[]; d: number } | undefined;
  for (let y = green.y - ring - size.h + 1; y <= green.y + ring; y += 1)
    for (let x = green.x - ring - size.w + 1; x <= green.x + ring; x += 1) {
      const r = { x, y, w: size.w, h: size.h };
      const d = far(green, r);
      if (d < 2 || d > ring || x < 1 || y < 1) continue;
      if (x + r.w >= world.map.width || y + r.h >= world.map.height) continue;
      if (best && d > best.d) continue;
      const rocks = roughRect(ctx, r, ground);
      if (rocks && (!best || d < best.d || rocks.length < best.rocks.length))
        best = { r, rocks, d };
    }
  return best;
}

/** Instead of widening the ring for no-ground line `cause`: true while a plot is being levelled
 * (the ring waits), or when one is wanted now; false when the ring should widen (this line had its
 * levelling, the law leaves the land be, or no rough plot lies inside the ring). */
export function levelInstead(ctx: SystemContext, cause: number): boolean {
  const { world, content } = ctx;
  const rows = levelsOf(world);
  if (rows.some((l) => l['state'] === 'plan')) return true;
  if (rows.some((l) => l['cause'] === cause) || ctx.state['levelLeft'] === cause) return false;
  const plot = roughPlot(ctx);
  if (!plot) return false;
  const law = landSetting(world, content);
  const at = { x: plot.r.x, y: plot.r.y };
  if (!landAllows(world, content, 'level')) {
    if (ctx.state['levelLeft'] === cause) return false;
    ctx.state['levelLeft'] = cause;
    ctx.emit('build.levelLeft', {
      causes: [cause, law?.line ?? 0].filter((l) => l > 0),
      data: { ...at, days: law?.s.days ?? '' },
    });
    return false;
  }
  const n = plot.rocks.length;
  const line = ctx.emit('build.levelWanted', {
    causes: [cause, law?.line ?? 0].filter((l) => l > 0),
    data: { ...at, rocks: n === 1 ? 'a boulder' : `${n} boulders` },
  });
  addEntity(world, 'level', {
    ...{ ...plot.r, rocks: plot.rocks, state: 'plan', line, cause, done: 0 },
  });
  layParts(ctx, content.seasons.shape.level.part, tiles(plot.r, world.map.width), line);
  return true;
}

/** Hourly: a plot whose parts all stand is levelled; its parts are lifted, each boulder's stone
 * lies where it stood, and every tile cites the line. */
export function tendLevels(ctx: SystemContext): void {
  const { world, content } = ctx;
  const map = world.map;
  const part = content.seasons.shape.level.part;
  for (const l of levelsOf(world).filter((r) => r['state'] === 'plan')) {
    const at = new Set(tiles(l as unknown as Rect, map.width));
    const parts = plansOf(world).filter(
      (p) => p['part'] === part && at.has((p['y'] as number) * map.width + (p['x'] as number)),
    );
    if (parts.some((p) => p['state'] !== 'built')) continue;
    const rocks = l['rocks'] as number[];
    const boulder = content.features.find((f) => f.kind === 'boulder');
    const stone = rocks.length * (boulder?.amount ?? 0);
    const heights = [...at].map((i) => map.elevation[i]!).sort((a, b) => a - b);
    const mid = heights[heights.length >> 1]!;
    const line = ctx.emit('build.plotLevelled', {
      causes: [l['line'] as number, ...parts.map((p) => p['done'] as number)]
        .filter((c, k, a) => c > 0 && a.indexOf(c) === k)
        .slice(0, 4),
      data: {
        x: l['x'] as number,
        y: l['y'] as number,
        stone,
        rocks: rocks.length === 1 ? 'boulder' : `${rocks.length} boulders`,
      },
    });
    for (const p of parts) {
      const [x, y] = [p['x'] as number, p['y'] as number];
      setBuilt(ctx, x, y, 0, line);
      removeEntity(world, 'plan', p.id);
      const i = y * map.width + x;
      map.elevation[i] = mid;
      map.tileCauses[i] = line;
      raiseChunk(map, x, y);
    }
    for (const i of boulder ? rocks : [])
      layItem(world, {
        ...{ kind: boulder!.yields, count: boulder!.amount },
        ...{ x: i % map.width, y: Math.floor(i / map.width), z: 0, made: line },
      });
    Object.assign(l, { state: 'done', done: line });
  }
}

/** No ground fits a house (`build.noGround`, once while none does): a rough plot inside the ring
 * is levelled first (6F Slice 5), else the town ring widens (P4.7) and the colony looks again. */
export function noGround(ctx: SystemContext, green: Spot, sleepers: number) {
  const { world, content, state } = ctx;
  state['noGround'] ||= ctx.emit('build.noGround', { causes: [state['need']!] });
  if (levelInstead(ctx, state['noGround']!) || !widenRing(ctx, state['noGround']!))
    return undefined;
  return chooseHouse(world, content, green, sleepers);
}
