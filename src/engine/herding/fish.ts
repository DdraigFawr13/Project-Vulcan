// Fishing (P5.4a, V-041): the same shape as foraging, for the water. While food is under its
// Food plate, a free person takes up fishing: the nearest stream, river or lake tile they can get
// beside (never water that is frozen), worked from its bank. Each `every` minutes a catch chance
// by fishing skill gives `count` fish, laid by the angler for haulers. Water that freezes ends the
// day's fishing. Taking up is a ledger line; each catch is not.
import { WATER, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { haveOf, stockOf, storeOf, wantOf } from '../goods/index.ts';
import { foundAreas, inAreas, isKnown, type Area } from '../map/index.ts';
import { besideReachable, reachFrom } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { isFrozen } from '../weather/index.ts';
import { fishCaught, fishShare, lakePull } from '../lean/index.ts';
import { able, busy, goBeside, layAround, outranked, people, practise } from '../band/index.ts';
import { priorityLine, scaled, skillOf, spotOf, worked } from '../band/index.ts';

const skillName = (content: EngineContent): string =>
  content.jobs.find((j) => j.id === content.work.fish.job)?.skill ?? '';

/** The water tiles of the kinds fished, found once per map (water is set once by the generator). */
const WATERS = new WeakMap<object, number[]>();
function watersOf(world: WorldState, content: EngineContent): number[] {
  let tiles = WATERS.get(world.map);
  if (!tiles) {
    const codes = content.work.fish.water.map((w) => (WATER as readonly string[]).indexOf(w));
    tiles = [];
    for (let i = 0; i < world.map.water.length; i += 1)
      if (codes.includes(world.map.water[i]!)) tiles.push(i);
    WATERS.set(world.map, tiles);
  }
  return tiles;
}

const NEAR = new WeakMap<object, { key: string; tiles: number[] }>();

/** Of those, the ones within reach of the store at (ox, oy) or at a found pool, kept while both
 * stay where they are. */
function watersNear(
  world: WorldState,
  content: EngineContent,
  ox: number,
  oy: number,
  pools: readonly Area[],
): readonly number[] {
  const { reach } = content.work.fish;
  const w = world.map.width;
  const key = `${ox},${oy},${reach}:${pools.join(';')}`;
  let near = NEAR.get(world.map);
  if (near?.key !== key) {
    const tiles = watersOf(world, content).filter((i) => {
      const [x, y] = [i % w, Math.floor(i / w)];
      return Math.max(Math.abs(x - ox), Math.abs(y - oy)) <= reach || inAreas(pools, x, y);
    });
    NEAR.set(world.map, (near = { key, tiles }));
  }
  return near.tiles;
}

/** The unfrozen water tile nearest `p` within reach of the store (or at a found pool) that they
 * can get beside. */
function chooseWater(ctx: SystemContext, p: EntityRow): number | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const first = storeOf(world)[0];
  const [ox, oy] = first ? [first['x'] as number, first['y'] as number] : [map.startX, map.startY];
  const here = spotOf(p);
  const taken = busy(world, p, 'fish');
  const near: [number, number][] = [];
  // A found fishing pool is fished however far off (V-206).
  const pools = foundAreas(content, map, 'fish', 3);
  // A valley leaning to fishing sends its anglers to the lakes while they hold fish (V-279).
  const pull = lakePull(world, content);
  for (const i of watersNear(world, content, ox, oy, pools)) {
    const [x, y] = [i % map.width, Math.floor(i / map.width)];
    if (isFrozen(map, i) || taken.has(i) || !isKnown(map, i)) continue;
    near.push([Math.max(Math.abs(x - here.x), Math.abs(y - here.y)) - pull(i), i]);
  }
  near.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const from = reachFrom(content, map, here);
  for (const [, i] of near.slice(0, 40)) if (besideReachable(world, content, from, i)) return i;
  return undefined;
}

/** Fishing is wanted when food is under its level and fewer than `crew` are already at it. */
function foodShort(ctx: SystemContext, full = false): { have: number; want: number } | undefined {
  const { world, content } = ctx;
  const want = wantOf(world, content, 'food');
  const line = full ? want : Math.floor((want * content.work.fish.from) / 100);
  // Counting the store is the dear part: skipped while the plate wants nothing.
  if (line <= 0) return undefined;
  const have = haveOf(world, content, 'food');
  return have < line ? { have, want } : undefined;
}

const endFishing = (p: EntityRow): false => {
  Object.assign(p, { job: '', target: -1, work: 0 });
  return false;
};

/** Takes up fishing when food is short and there is water to fish and nobody who puts it higher. */
export function takeUpFishing(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const map = world.map;
  const def = content.work.fish;
  const short = foodShort(ctx);
  if (!short || !able(content, p, def.job)) return false;
  const crew = people(world).filter((q) => q.id !== p.id && q['job'] === 'fish').length;
  if (crew >= def.crew) return false;
  if (outranked(ctx, p, def.job, (q) => chooseWater(ctx, q) !== undefined)) return false;
  const water = chooseWater(ctx, p);
  if (water === undefined || !goBeside(ctx, p, water % map.width, Math.floor(water / map.width)))
    return false;
  const stock = content.work.stock.find((s) => s.good === 'food');
  p['took'] = ctx.emit('work.tookUpFishing', {
    causes: [
      stockOf(world, 'food')?.['line'] as number | undefined,
      priorityLine(world, p.id, def.job),
    ].filter((l): l is number => l !== undefined),
    actors: [p.id],
    data: {
      name: p['name'] as string,
      water: WATER[map.water[water]!] || 'water',
      good: stock?.name ?? 'food',
      ...short,
    },
  });
  Object.assign(p, { job: 'fish', target: water, work: scaled(ctx, p, def.job, def.every) });
  return true;
}

/** One minute fishing: walk to the bank, then every `every` minutes a catch chance. False when
 * the water has frozen or cannot be reached (they look for work again). */
export function fishing(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const map = world.map;
  const def = content.work.fish;
  const target = p['target'] as number;
  if (target < 0 || isFrozen(map, target)) return endFishing(p);
  const [x, y] = [target % map.width, Math.floor(target / map.width)];
  const here = spotOf(p);
  if (here.z !== 0 || Math.abs(here.x - x) + Math.abs(here.y - y) !== 1)
    return goBeside(ctx, p, x, y) || endFishing(p);
  p['work'] = (p['work'] as number) - 1;
  worked(ctx, p, def.job);
  practise(ctx, p, skillName(content), p['took'] as number);
  if ((p['work'] as number) > 0) return true;
  p['work'] = scaled(ctx, p, def.job, def.every);
  if (!foodShort(ctx, true)) return endFishing(p);
  const level = skillOf(world, p, skillName(content));
  // A lake gives what fish it still holds (6U Slice 3, V-276 q5).
  const best = Math.min(def.most, def.chance + def.perLevel * level);
  const chance = Math.floor((best * fishShare(world, target)) / 100);
  if (ctx.rng().int(100) < chance) {
    const laid = layAround(ctx, 'fish', def.count, here, p['took'] as number);
    ctx.state['fished'] = (ctx.state['fished'] ?? 0) + laid;
    fishCaught(world, target, laid);
  }
  return true;
}
