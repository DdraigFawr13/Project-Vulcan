// Mining (P4.1, V-086, V-087, V-041): nobody is ordered. While an ingot plate asks for a metal the
// colony has no ore for, a free person able for the `mine` job takes up whatever the shaft needs
// next: sinking it a level (a ladder of logs for the first), tunnelling toward the vein through
// open ground and then the cheapest rock or earth, or mining a vein tile they can get beside.
// Also digging clay for a wall that waits for it. Ore, rubble and clay lie where they come out
// and haulers carry them up (haul.ts). Taking up, each level, tile dug and vein mined are lines.
import { itemName, type EntityRow } from '../core/index.ts';
import { haveOf, layItem, stockOf, trailText, wantOf } from '../goods/index.ts';
import { diggable, layerOf, openAround, setTile } from '../map/index.ts';
import {
  isAdit,
  metalsOf,
  nextDig,
  oreShort,
  plateOf,
  saltCause,
  saltShort,
  searchDig,
  siteShaft,
  shaftFor,
  veinOpen,
} from '../mine/index.ts';
import { besideReachable, pack, reachFrom, unpack, type Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { noteFarDig } from '../build/index.ts';
import { leanTook } from '../lean/index.ts';
import { walling, wallWork } from './cavewall.ts';
import { cellarWork, cutWork, dugCellar, dugCut } from './cellar.ts';
import { fallWork, waits } from './fallwork.ts';
import { darkVeins, veinShown } from './veinshown.ts';
import { noteDug } from '../workings/index.ts';
import { clayWork } from './clay.ts';
import { ladderOf, laddered, sinking } from './shaft.ts';
import { practiseMining, start, stop, takenBy, type Kind, type Task } from './minetask.ts';
import { longPlanned, passedOver, planSeen, setOut, takingUp } from './minefar.ts';
import { able, declineIfUnable, goBeside, layAround, outranked, people } from '../band/index.ts';
import { couldHave, priorityLine, readyFor, spotOf, worked } from '../band/index.ts';

/** The tiles of each metal's vein on each level, found once: a vein tile is only ever mined away
 * (never grown), so a cached tile that no longer holds the vein is dropped as it is met. */
const veinTiles = new WeakMap<object, Map<number, number[]>>();
function tilesOf(layer: { features: ArrayLike<number> }, f: number): number[] {
  let byMetal = veinTiles.get(layer);
  if (!byMetal) veinTiles.set(layer, (byMetal = new Map()));
  let tiles = byMetal.get(f);
  if (!tiles) {
    byMetal.set(f, (tiles = []));
    for (let i = 0; i < layer.features.length; i += 1) if (layer.features[i] === f) tiles.push(i);
  }
  return tiles;
}

/** The nearest vein tile of `metal` someone can get beside (`veinOpen`), as a packed node. */
function veinFor(ctx: SystemContext, p: EntityRow, metal: string): number | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const f = content.features.findIndex((d) => d.id === metal) + 1;
  const z = content.features[f - 1]?.vein?.level ?? 0;
  const layer = map.levels[z - 1];
  if (!layer) return undefined;
  const taken = takenBy(ctx, p);
  const here = spotOf(p);
  const reach = reachFrom(content, map, here);
  const tiles = tilesOf(layer, f);
  for (let k = tiles.length - 1; k >= 0; k -= 1)
    if (layer.features[tiles[k]!] !== f) tiles.splice(k, 1);
  // Nearest first (ties in tile order): the first that can be stood beside is the one.
  const near = tiles
    .filter((i) => !taken.has(pack(map, { x: 0, y: 0, z }) + i))
    .map((i) => [
      Math.max(Math.abs((i % map.width) - here.x), Math.abs(Math.floor(i / map.width) - here.y)),
      i,
    ])
    .sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
  const best = near.find(([, i]) => veinOpen(world, content, reach, f, i!));
  return best && pack(map, { x: best[1]! % map.width, y: Math.floor(best[1]! / map.width), z });
}

/** A search tunnel for `metal` (V-215): one at a time, from a shaft at its level, while none of
 * its seams is found; the task and its causes (the want and the shaft's plan). */
function searchFor(
  ctx: SystemContext,
  p: EntityRow,
  metal: string,
  causes: number[],
  others: EntityRow[],
): Omit<Task, 'what' | 'good' | 'have' | 'want' | 'word'> | undefined {
  const { world, content } = ctx;
  if (siteShaft(world, content, metal)) return undefined;
  const map = world.map;
  const size = map.width * map.height;
  const z = content.features.find((f) => f.id === metal)?.vein?.level ?? 0;
  // One search tunnel at a time on a level, whoever is still on their way to it.
  const searching = (q: EntityRow) =>
    q['task'] === 'tunnel' &&
    Math.floor((q['target'] as number) / size) === z &&
    !shaftFor(world, q['what'] as string);
  if (others.some(searching)) return undefined;
  const taken = new Set(
    [...takenBy(ctx, p)].filter((n) => Math.floor(n / size) === z).map((n) => n % size),
  );
  const dig = searchDig(ctx, metal, causes, taken);
  if (!dig) return undefined;
  const tile = unpack(map, z * size + dig.tile);
  return {
    ...(dig.fresh && { search: dig.fresh }),
    causes: [...causes, dig.shaft['line'] as number],
    kind: 'tunnel',
    plan: dig.shaft.id,
    target: pack(map, tile),
    minutes: content.work.mine.dig,
  };
}

/** What this person would do next, or undefined when nothing is wanted. */
function workFor(ctx: SystemContext, p: EntityRow): Task | undefined {
  const t = fallWork(ctx, p) ?? wallWork(ctx, p) ?? anyWork(ctx, p);
  // Work waits where a flood stands (6F Slice 6), and is none of theirs if they cannot get
  // beside it: someone cut off took up such a task every minute and never set out.
  return t && !waits(ctx, t) && besides(ctx, p, t.target) ? t : undefined;
}

/** Whether `p` can get beside packed tile `target` (none: a sink task's own walk). */
function besides(ctx: SystemContext, p: EntityRow, target: number): boolean {
  if (target < 0) return true;
  const { world, content } = ctx;
  const at = unpack(world.map, target);
  const reach = reachFrom(content, world.map, spotOf(p));
  return besideReachable(world, content, reach, at.y * world.map.width + at.x, at.z);
}

/** What this person would do next in the mines and pits, floods aside. */
function anyWork(ctx: SystemContext, p: EntityRow): Task | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const mine = content.work.mine;
  const others = people(world).filter((q) => q.id !== p.id && q['job'] === 'mine');
  const saltId = content.work.cure.salt.item;
  let search: Task | undefined;
  for (const metal of [...metalsOf(content), saltId]) {
    const def = content.features.find((f) => f.id === metal)!;
    const salt = metal === saltId;
    const coming = others.filter((q) => q['task'] === 'mine' && q['what'] === metal).length;
    const short = salt ? saltShort(world, content) : oreShort(world, content, metal);
    if (short - coming * def.amount <= 0) continue;
    const ingot = plateOf(content, metal);
    const plate = stockOf(world, ingot);
    // Salt is wanted by the curer, not a plate: its causes are the curer's lines (mine/salt.ts).
    const base = salt
      ? {
          what: metal,
          causes: [saltCause(world)].filter(Boolean),
          good: itemName(content, def.yields!),
          have: haveOf(world, content, def.yields!),
          want: content.work.cure.salt.per,
        }
      : {
          what: metal,
          causes: [(plate?.['line'] as number) ?? 0].filter(Boolean),
          good: content.work.stock.find((s) => s.good === ingot)?.name ?? ingot,
          have: haveOf(world, content, ingot),
          want: wantOf(world, content, ingot),
        };
    const word = (kind: Exclude<Kind, 'wall'>): string =>
      mine.words[kind].replace('{m}', kind === 'mine' ? itemName(content, def.yields!) : metal);
    const vein = veinFor(ctx, p, metal);
    if (vein !== undefined)
      return {
        ...base,
        kind: 'mine',
        plan: 0,
        target: vein,
        minutes: mine.vein,
        word: word('mine'),
      };
    const shaft = shaftFor(world, metal);
    if (!shaft) {
      // A search tunnel waits for any known work below (V-215): the first ore that wants one.
      const found = search ? undefined : searchFor(ctx, p, metal, base.causes, others);
      if (found) search = { ...base, ...found, word: mine.words.search.replace('{m}', metal) };
      continue;
    }
    const mate = (kind: Kind) => others.some((q) => q['task'] === kind && q['plan'] === shaft.id);
    // The shaft's plan line is a cause of the taking up, after the plate's.
    const causes = [...base.causes, shaft['line'] as number];
    if (shaft['state'] !== 'done') {
      const ladder =
        shaft['depth'] === 0 && !isAdit(world, shaft.id) ? ladderOf(content) : undefined;
      planSeen(ctx, shaft);
      if (mate('sink') || passedOver(ctx, shaft.id, p)) continue;
      if (ladder && !laddered(ctx, p, metal, ladder, base.causes[0])) continue;
      return {
        ...base,
        causes,
        kind: 'sink',
        plan: shaft.id,
        target: -1,
        minutes: mine.shaft,
        word: word('sink'),
      };
    }
    if (mate('tunnel')) continue;
    const z = shaft['to'] as number;
    const foot = { x: shaft['x'] as number, y: shaft['y'] as number, z };
    const size = map.width * map.height;
    const taken = new Set(
      [...takenBy(ctx, p)].filter((n) => Math.floor(n / size) === z).map((n) => n % size),
    );
    const dig = nextDig(world, content, foot, metal, taken);
    if (!dig) continue;
    const tile = unpack(map, z * size + dig.tile);
    const minutes = layerOf(map, z)!.features[dig.tile] ? mine.vein : mine.dig;
    return {
      ...base,
      causes,
      kind: 'tunnel',
      plan: shaft.id,
      target: pack(map, tile),
      minutes,
      word: word('tunnel'),
    };
  }
  return search ?? cellarWork(ctx, p) ?? cutWork(ctx, p) ?? clayWork(ctx, p);
}

/** Mining, while an ingot plate is short of ore the colony cannot feed from an open vein, or a
 * wall waits for clay, unless they are not able (and say so if the player raised it for them) or
 * someone free puts it higher. */
export function takeUpMining(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const t = workFor(ctx, p);
  if (!t) return false;
  const job = content.work.mine.job;
  if (!able(content, p, job)) {
    declineIfUnable(ctx, p, job);
    return false;
  }
  // A plan waiting `mine.wait` days goes to whoever is free, not only the best placed (V-227).
  const waited = t.kind === 'sink' && longPlanned(ctx, t.plan);
  const could = (q: EntityRow) => couldHave(ctx, q, job) && workFor(ctx, q) !== undefined;
  if (!waited && outranked(ctx, p, job, could)) return false;
  // A pick is needed (V-195): without one they knap their own or do other work.
  const tool = readyFor(ctx, p, job);
  if (tool !== 'ok') return tool === 'knap';
  p['took'] = ctx.emit('work.tookUp', {
    causes: [...t.causes, ...[priorityLine(world, p.id, job)].filter((l): l is number => !!l)],
    actors: [p.id],
    data: { name: p['name'] as string, work: t.word, good: t.good, have: t.have, want: t.want },
  });
  start(ctx, p, t);
  takingUp(ctx, p, t);
  return true;
}

/** Carries on with the same kind of task after one is done, without a new taking up. */
function carryOn(ctx: SystemContext, p: EntityRow): boolean {
  const t = workFor(ctx, p);
  if (!t || t.kind !== p['task'] || !couldHave(ctx, p, ctx.content.work.mine.job))
    return stop(ctx, p);
  start(ctx, p, t);
  return true;
}

/** One minute of mining for someone who has taken it up; false when the task ended. */
export function mining(ctx: SystemContext, p: EntityRow): boolean {
  if (p['task'] === 'sink')
    return waits(ctx, { target: -1, plan: p['plan'] as number }) ? stop(ctx, p) : sinking(ctx, p);
  if (p['task'] === 'wall') {
    const going = walling(ctx, p);
    return going === 'done' ? carryOn(ctx, p) : going;
  }
  const { world, content } = ctx;
  const map = world.map;
  const target = p['target'] as number;
  if (target < 0) return stop(ctx, p);
  const { x, y, z } = unpack(map, target);
  const layer = layerOf(map, z);
  const i = y * map.width + x;
  // The tile must still be rock or earth (a vein tile still holds its vein). A tunnel's next tile
  // not yet shown may be open ground instead (a cave, water): it is only shown, below.
  const kind = layer && content.terrain.kinds[layer.tiles[i]!];
  if (!layer || !kind) return stop(ctx, p);
  const unseen = p['task'] === 'tunnel' && !map.levels[z - 1]?.known[i] && !diggable(kind);
  if (!diggable(kind) && !unseen) return stop(ctx, p);
  if (p['task'] === 'mine' && !layer.features[i]) return stop(ctx, p);
  const here = spotOf(p);
  if (here.z !== z || Math.abs(here.x - x) + Math.abs(here.y - y) !== 1)
    return (goBeside(ctx, p, x, y, z) && setOut(ctx, p)) || stop(ctx, p);
  if (waits(ctx, { target, plan: p['plan'] as number })) return stop(ctx, p);
  if (unseen) {
    // Nothing to dig: standing beside it shows it, and the way is found again.
    openAround(ctx, x, y, z, p['took'] as number);
    return carryOn(ctx, p);
  }
  p['work'] = (p['work'] as number) - 1;
  worked(ctx, p, content.work.mine.job);
  practiseMining(ctx, p);
  if ((p['work'] as number) > 0) return true;
  dig(ctx, p, { x, y, z });
  return carryOn(ctx, p);
}

/** The `mine.clayDug` line for `count` clay dug at `at`; a bank dug for the kiln far from it
 * counts toward a clay yard there (6D Slice 2). */
function clayDug(ctx: SystemContext, p: EntityRow, at: Spot, count: number): number {
  const line = ctx.emit('mine.clayDug', {
    causes: [p['took'] as number],
    actors: [p.id],
    data: {
      name: p['name'] as string,
      count,
      where: at.z ? `on level ${at.z}` : 'at the clay bank',
      part: p['what'] as string,
    },
  });
  if (at.z === 0 && p['what'] === 'kiln') noteFarDig(ctx, 'clay', at.x, at.y, line);
  return line;
}

/** The line for rock or earth dug at `at`: a room cut into a face on the surface (6F Slice 6)
 * says so (`mine.cut`), not "level 0". */
function dugLine(ctx: SystemContext, p: EntityRow, at: Spot, rock: string, gave: string): number {
  const cut = p['what'] === 'cut' && at.z === 0;
  return ctx.emit(cut ? 'mine.cut' : 'mine.dug', {
    causes: [p['took'] as number],
    actors: [p.id],
    data: { name: p['name'] as string, rock, level: at.z, gave },
  });
}

/** The tile is dug out (or the vein mined): floor is left, what it gives lies there, the ground
 * around it is shown. */
function dig(ctx: SystemContext, p: EntityRow, at: Spot): void {
  const { world, content } = ctx;
  const map = world.map;
  const layer = layerOf(map, at.z)!;
  const i = at.y * map.width + at.x;
  const rock = layer.tiles[i]!;
  const kind = content.terrain.kinds[rock]!;
  const feature = layer.features[i] ? content.features[layer.features[i]! - 1] : undefined;
  const base = { name: p['name'] as string };
  let line: number;
  let item: string | undefined;
  let count = 0;
  if (feature?.yields) {
    [item, count] = [feature.yields, feature.amount];
    // Ore and salt dug count for the valley's leans (6U Slice 4, V-279 q2).
    leanTook(world, content, feature.id, count);
    line = ctx.emit('mine.veinMined', {
      causes: [p['took'] as number],
      actors: [p.id],
      data: { ...base, count, metal: feature.id, what: itemName(content, feature.yields) },
    });
  } else if (p['task'] === 'clay') {
    [item, count] = [kind.digs?.item, kind.digs?.count ?? 0];
    line = clayDug(ctx, p, at, count);
  } else {
    [item, count] = [kind.digs?.item, kind.digs?.count ?? 0];
    line = dugLine(ctx, p, at, kind.name, item ? `: ${count} ${itemName(content, item)}` : '');
  }
  // A clay bank dug on the surface leaves river sand (V-206).
  const floors = content.work.mine.floors;
  const floor = kind.stone ? floors.stone : at.z === 0 ? floors.bank : floors.earth;
  setTile(
    ctx,
    at.x,
    at.y,
    content.terrain.kinds.findIndex((k) => k.id === floor),
    line,
    at.z,
  );
  noteDug(ctx, p, at, line, rock);
  const fresh = darkVeins(ctx, at);
  openAround(ctx, at.x, at.y, at.z, line);
  for (const f of fresh) veinShown(ctx, p, f, at.z, line);
  if (p['task'] === 'tunnel') dugCellar(ctx, p, line);
  if (p['task'] === 'tunnel') dugCut(ctx, p, line);
  // A vein's ore keeps the tile it came from (P4.6): the step its ingots and tools carry on.
  const trail = feature?.yields
    ? trailText([{ s: 'mined', who: base.name, tick: world.tick, ...at, k: feature.yields }])
    : '';
  if (item && count) layYield(ctx, item, count, at, line, trail);
}

/** Lays what the digging gave on the open ground around the tile; whatever finds no free tile
 * lies on the dug tile itself, on top of a stack if one is there: nothing vanishes. */
export function layYield(
  ctx: SystemContext,
  item: string,
  count: number,
  at: Spot,
  made: number,
  trail = '',
) {
  const left = count - layAround(ctx, item, count, at, made, trail);
  if (left > 0) layItem(ctx.world, { kind: item, count: left, ...at, made }, { trail });
}
