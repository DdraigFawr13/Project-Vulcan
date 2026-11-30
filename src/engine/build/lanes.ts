// Lanes and the High Street (6D Slice 1, V-244, V-245): when no plot by a road is left inside the
// town for a home that keeps the Town ways law, the colony plans a lane, a short stone road from
// the nearest road (or the green) to the best free ground, and homes then line it. Under "Set out
// from the square" a lane runs straight out from the green first. At the High Street's stage the
// most walked road is planned wider. Both are `road` rows (`kind` lane, high) whose plans wait for
// stone like any part; builders take them under the Roads row, lanes under the Lanes row (6D
// Slice 4, `planRank`). No Send back (V-124).
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { dirFrom, ROAD_KIND, wantOf } from './houses.ts';
import { INN_HALL } from './hall.ts';
import { hallOf } from './homes.ts';
import { HALL_KIND, LANE_KIND, MARKET_KIND } from './kinds.ts';
import { FORD_PARTS } from './fords.ts';
import { partOf } from './plans.ts';
import { layable, roadsOf } from './roads.ts';
import { chooseHouse, inRect, outsideOf, type Rect, type Site } from './site.ts';
import { gapTo, roadWords, streetFit, wordsFor, type Fit, type Ways } from './streets.ts';

/** The houses the Hall row builds: the new hall (house row `inn` `INN_HALL`) and the
 * rooms the hall adds (`of` the hall). */
function hallWork(world: WorldState): Set<number> {
  const hall = hallOf(world);
  const out = new Set<number>();
  for (const h of world.entities['house'] ?? [])
    if (h['inn'] === INN_HALL || (hall && h['of'] === hall.id && h.id !== hall.id)) out.add(h.id);
  return out;
}

/** A plan's rank for builders: a road part by the Roads row, a lane's (6D Slice 4) by the Lanes
 * row, the new hall's and the hall's rooms' by the Hall row, every other plan by the Houses row;
 * so at 4, last, roads wait behind the rest. */
export function planRank(world: WorldState, content: EngineContent): (r: EntityRow) => number {
  const roadPart = content.buildings.roads.part;
  const roads = wantOf(world, content, ROAD_KIND).level;
  const rest = wantOf(world, content).level;
  // A lane's plans by the Lanes row, the square's and the cart yard's by the Market row (Slice 6).
  const rows: Record<string, number> = {
    lane: wantOf(world, content, LANE_KIND).level,
    square: wantOf(world, content, MARKET_KIND).level,
    yard: wantOf(world, content, MARKET_KIND).level,
  };
  const kindOf = new Map(roadsOf(world).map((r) => [r['line'] as number, r['kind'] as string]));
  const hall = hallWork(world);
  const hallRow = wantOf(world, content, HALL_KIND).level;
  // Stepping stones and bridges go under the Roads row too (6D Slice 5).
  return (r) =>
    FORD_PARTS.has(r['part'] as string)
      ? roads
      : r['part'] !== roadPart
        ? hall.has(r['house'] as number)
          ? hallRow
          : rest
        : (rows[kindOf.get(r['line'] as number) ?? ''] ?? roads);
}

/** Road and lane tiles laid or planned. */
const roadTiles = (world: WorldState): Set<number> =>
  new Set(
    roadsOf(world)
      .filter((r) => r['state'] !== 'next')
      .flatMap((r) => r['tiles'] as number[]),
  );

const cheb = (w: number, a: number, b: number): number =>
  Math.max(Math.abs((a % w) - (b % w)), Math.abs(Math.floor(a / w) - Math.floor(b / w)));

/** The four tiles beside `i`, none across the map's left or right edge. */
const sides = (w: number, i: number): number[] =>
  [i % w > 0 ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0);

/** The ground a lane may not cross: the site and the tile kept clear round it. */
const ringOf = (site: Rect) => ({ x: site.x - 1, y: site.y - 1, w: site.w + 2, h: site.h + 2 });

/** The High Street's tiles, laid or planned: its widening and the road it widens (6D review q2,
 * lanes branch off it); none before it is planned. */
function highTiles(world: WorldState): Set<number> {
  const high = roadsOf(world).find((r) => r['kind'] === 'high');
  if (!high) return new Set();
  const same = (r: EntityRow) => r['from'] === high['from'] && r['to'] === high['to'];
  return new Set(
    roadsOf(world)
      .filter((r) => r['state'] !== 'next' && (r === high || (!r['kind'] && same(r))))
      .flatMap((r) => r['tiles'] as number[]),
  );
}

/** Open ground a lane can start from: beside a road or within two tiles of the green; `high`,
 * only beside the High Street. */
function laneGoal(world: WorldState, green: Spot, high = false): (i: number) => boolean {
  const width = world.map.width;
  if (high) {
    const street = highTiles(world);
    return (i) => sides(width, i).some((j) => street.has(j));
  }
  const roads = roadTiles(world);
  const g = green.y * width + green.x;
  return (i) => cheb(width, i, g) <= 2 || sides(width, i).some((j) => roads.has(j));
}

/** Whether the town has a High Street, laid or planned, for lanes to branch off. */
const hasHigh = (world: WorldState): boolean => roadsOf(world).some((r) => r['kind'] === 'high');

/** Every tile a way in may stand on for a lane of at most `most` tiles to reach it: the tiles
 * beside the open ground a lane can cover from a road or the green (`lanePather`). */
export function laneReach(
  ctx: SystemContext,
  green: Spot,
  most: number,
  high = false,
): Set<number> {
  const width = ctx.world.map.width;
  const fits = layable(ctx);
  const goal = laneGoal(ctx.world, green, high);
  const size = width * ctx.world.map.height;
  let edge: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < size; i += 1) if (fits(i) && goal(i)) (seen.add(i), edge.push(i));
  for (let step = 1; step < most && edge.length; step += 1) {
    const next: number[] = [];
    for (const i of edge)
      for (const j of sides(width, i)) if (!seen.has(j) && fits(j)) (seen.add(j), next.push(j));
    edge = next;
  }
  const near = new Set(seen);
  for (const i of seen) for (const j of sides(width, i)) near.add(j);
  return near;
}

/** The shortest way (four sides a step, at most `most` tiles) over open ground from beside a
 * site's way in to a tile beside a road or next to the green, never across the ground kept clear
 * round the site: the lane's tiles, or undefined. */
function lanePather(ctx: SystemContext, green: Spot, most: number, high = false) {
  const width = ctx.world.map.width;
  const fits = layable(ctx);
  const goal = laneGoal(ctx.world, green, high);
  return (site: Rect & { door: Spot }): number[] | undefined => {
    const ring = ringOf(site);
    const ok = (i: number) => fits(i) && !inRect(ring, i % width, Math.floor(i / width));
    const out = outsideOf(site, site.door);
    const start = out.y * width + out.x;
    const from = new Map<number, number>([[start, -1]]);
    let edge = [start];
    for (let step = 0; step < most && edge.length; step += 1) {
      const next: number[] = [];
      for (const i of edge)
        for (const j of sides(width, i)) {
          if (from.has(j) || !ok(j)) continue;
          from.set(j, i);
          if (goal(j)) {
            const tiles: number[] = [];
            for (let k = j; k !== start; k = from.get(k)!) tiles.push(k);
            return tiles.reverse();
          }
          next.push(j);
        }
      edge = next;
    }
    return undefined;
  };
}

/** The street fit for the ground a lane is planned to: room beside its neighbours, and a door
 * whose way in a lane of at most `lane.most` tiles can reach from a road or the green (`high`,
 * from the High Street only). */
function laneFit(ctx: SystemContext, green: Spot, high = false): Fit {
  const most = ctx.content.town.lane.most;
  const way = lanePather(ctx, green, most, high);
  const near = streetFit(ctx.world, ctx.content, laneReach(ctx, green, most, high));
  return (r, first) => {
    const fit = near(r, first);
    return fit && way({ ...r, door: fit.door }) ? fit : undefined;
  };
}

/** "Set out from the square": a lane straight out from the green along the way's longer axis,
 * then across to beside the site's way in; undefined when anything stands in the way. */
function straightOut(ctx: SystemContext, green: Spot, site: Site, most: number) {
  const width = ctx.world.map.width;
  const fits = layable(ctx);
  const roads = roadTiles(ctx.world);
  const out = outsideOf(site, site.door);
  const ring = ringOf(site);
  const [dx, dy] = [out.x - green.x, out.y - green.y];
  const alongX = Math.abs(dx) >= Math.abs(dy);
  const tiles: number[] = [];
  let [x, y] = alongX
    ? [green.x + 2 * Math.sign(dx), green.y]
    : [green.x, green.y + 2 * Math.sign(dy)];
  // Out from the green, then across, stopping a tile short of the way in.
  while (Math.max(Math.abs(x - out.x), Math.abs(y - out.y)) > 1) {
    const i = y * width + x;
    if (!roads.has(i)) {
      if (!fits(i) || inRect(ring, x, y) || tiles.length >= most) return undefined;
      tiles.push(i);
    }
    if (alongX && x !== out.x) x += Math.sign(out.x - x);
    else if (!alongX && y !== out.y) y += Math.sign(out.y - y);
    else if (x !== out.x) x += Math.sign(out.x - x);
    else y += Math.sign(out.y - y);
  }
  return tiles.length ? tiles : undefined;
}

/** Plans a road row of `kind` on `tiles` and a road part a tile, under `line`. */
export function layOut(
  ctx: SystemContext,
  rows: { from: string; to: string; kind: string },
  tiles: readonly number[],
  line: number,
): void {
  const { world, content } = ctx;
  const part = partOf(content, content.buildings.roads.part)!;
  const width = world.map.width;
  addEntity(world, 'road', { ...rows, tiles: [...tiles], walks: 0, state: 'plan', line, laid: 0 });
  for (const i of tiles)
    addEntity(world, 'plan', {
      ...{ part: part.id, x: i % width, y: Math.floor(i / width), z: 0 },
      ...{ have: 0, also: 0, work: -1, state: 'plan' },
      ...{ line, done: 0, waited: 0, shut: 0, held: 0, house: 0 },
    });
}

/** No road-side plot is left for a home (site `site` is the best free ground as before): plans a
 * lane from the nearest road or the green (`high`, the High Street) to beside its way in, citing
 * `cause`. The line, or 0 when no lane can be laid there. */
export function planLane(
  ctx: SystemContext,
  green: Spot,
  site: Site,
  how: { square: boolean; high: boolean },
  cause: number,
): number {
  const { world, content } = ctx;
  const most = content.town.lane.most;
  const straight = how.square ? straightOut(ctx, green, site, most) : undefined;
  const offHigh = how.high && !straight ? lanePather(ctx, green, most, true)(site) : undefined;
  const tiles = straight ?? offHigh ?? lanePather(ctx, green, most)(site);
  if (!tiles?.length) return 0;
  const width = world.map.width;
  const end = tiles[tiles.length - 1]!;
  const start = roadsOf(world).find(
    (r) => r['state'] !== 'next' && (r['tiles'] as number[]).some((t) => cheb(width, t, end) <= 1),
  );
  const from =
    straight || !start ? 'the green' : start['kind'] === 'lane' ? 'an older lane' : wordsFor(start);
  const to = `the ground ${dirFrom(green, site)} of the green`;
  const set = wantOf(world, content, ROAD_KIND).line;
  const line = ctx.emit('town.lanePlanned', {
    causes: [cause, ...(set ? [set] : [])].filter((l) => l > 0),
    data: { tiles: tiles.length, from, to },
  });
  layOut(ctx, { from, to, kind: 'lane' }, tiles, line);
  return line;
}

/** At the High Street's stage, once: the laid road walked most (a worn-way road, not a lane) is
 * planned `high.width` tiles wide on the side with more open ground, citing `cause` (the stage
 * line) and the road's own line. The line, or 0 when no road can be widened. */
export function planHighStreet(ctx: SystemContext, cause: number, valley: string): number {
  const { world } = ctx;
  if (roadsOf(world).some((r) => r['kind'] === 'high')) return 0;
  const wear = (r: EntityRow) =>
    (r['tiles'] as number[]).reduce((n, i) => n + world.map.wear[i]!, 0);
  // The most walked now, by the wear on its tiles; the next if one cannot be widened.
  const roads = roadsOf(world)
    .filter((r) => r['state'] === 'built' && !r['kind'] && (r['tiles'] as number[]).length > 1)
    .sort((a, b) => wear(b) - wear(a) || a.id - b.id);
  for (const road of roads) {
    const more = widening(ctx, road['tiles'] as number[]);
    if (!more) continue;
    const line = ctx.emit('town.highStreet', {
      causes: [cause, road['laid'] as number].filter((l) => l > 0),
      data: { from: road['from'] as string, to: road['to'] as string, tiles: more.length, valley },
    });
    const names = { from: road['from'] as string, to: road['to'] as string };
    layOut(ctx, { ...names, kind: 'high' }, more, line);
    return line;
  }
  return 0;
}

/** The tiles that widen a road of `tiles` (two or more) to `high.width`, on the side with more
 * open ground, or undefined when under half of them are open. */
function widening(ctx: SystemContext, tiles: readonly number[]): number[] | undefined {
  const { world, content } = ctx;
  const width = world.map.width;
  const fits = layable(ctx);
  // Across the way at each tile, `layer` tiles out on one side (+1) or the other (-1).
  const across = (k: number, sign: number, layer: number): number => {
    const [a, b] = k + 1 < tiles.length ? [k, k + 1] : [k - 1, k];
    const [ta, tb] = [tiles[a] ?? 0, tiles[b] ?? 0];
    const dx = Math.sign((tb % width) - (ta % width));
    const dy = Math.sign(Math.floor(tb / width) - Math.floor(ta / width));
    const t = tiles[k] ?? 0;
    const x = (t % width) - sign * layer * dy;
    return x < 0 || x >= width ? -1 : t + sign * layer * (dx * width - dy);
  };
  const extra = content.town.high.width - 1;
  const side = (sign: number) =>
    tiles
      .flatMap((_, k) => Array.from({ length: extra }, (_, l) => across(k, sign, l + 1)))
      .filter((i) => i >= 0 && fits(i) && !tiles.includes(i));
  const [left, right] = [side(1), side(-1)];
  const more = [...new Set(left.length >= right.length ? left : right)];
  return more.length * 2 < tiles.length * extra ? undefined : more;
}

/** A home's pick from `chooseHouse`. */
type Pick = NonNullable<ReturnType<typeof chooseHouse>>;
type SiteBy = (fit: Fit | undefined, widen: boolean) => Pick | undefined;

/** No road-side plot left: the best ground with room beside its neighbours that a lane can reach
 * (off the High Street first, once there is one, 6D review q2; then the ring widened if none is
 * left), and a lane to it unless the wider ring already has a plot by a road. */
function byLane(ctx: SystemContext, green: Spot, ways: Ways, site: SiteBy) {
  const room = laneFit(ctx, green);
  const high = hasHigh(ctx.world) ? site(laneFit(ctx, green, true), false) : undefined;
  const base = high ?? site(room, false) ?? site(room, true);
  let pick = base && site(streetFit(ctx.world, ctx.content), false);
  const how = { square: ways.setting === 'square', high: !!high };
  const lane = base && !pick ? planLane(ctx, green, base.site, how, ways.law) : 0;
  if (lane) pick = site(streetFit(ctx.world, ctx.content), false);
  return { pick, lane };
}

/** Sites a home as the Town ways law shapes it (streets.ts `waysFor`): `site(fit, widen)` runs
 * the siting, with a street fit or as before, widening the ring only when `widen`. A home that
 * keeps the law lines a road; with no road-side plot left a lane is planned and it lines that;
 * failing both, or for a household that refuses, it goes where the ground suits. The pick, the
 * words its line ends with and the lines it cites. */
export function siteByWays(
  ctx: SystemContext,
  green: Spot,
  ways: Ways | undefined,
  site: SiteBy,
): { pick: Pick; words: string; causes: number[] } | undefined {
  const no = ways?.refused;
  if (!ways || no) {
    const pick = site(undefined, true);
    const words = no
      ? `, where the ground suits them best: ${no.name} will not build ${ways!.days} (${no.why})`
      : '';
    return pick && { pick, words, causes: no ? [no.line] : [] };
  }
  let pick = site(ways.fit, false);
  let lane = 0;
  if (!pick) ({ pick, lane } = byLane(ctx, green, ways, site));
  if (pick) {
    const gap = gapTo(ctx.world, pick.site);
    const road = roadWords(ctx.world, pick.site);
    const words = `, its door on ${road} and ${gap} tiles from its neighbour: ${ways.name}, as the Town ways law asks`;
    return { pick, words, causes: [...ways.cites, lane].filter((l) => l > 0) };
  }
  const fallback = site(undefined, true);
  const words = lane
    ? ', where the ground allows: the new lane left no plot with room beside its neighbours'
    : ', where the ground allows: no plot by a road was left and no lane could be laid';
  return fallback && { pick: fallback, words, causes: [...ways.cites, lane].filter((l) => l > 0) };
}
