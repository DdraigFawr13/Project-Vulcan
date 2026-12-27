// A breach (V-434 q2): a storyteller threat from an opened cave with something in it. Whoever
// works on its level finds a sign; about a week on they come up by night, hungry, by the ways the
// miners made (a beast that cannot climb a ladder digs its own way, in twice the time), to the
// nearest fold, else the food store. Those keeping arms may meet them at the mine's mouth; else
// they reach what they came for and those near may stand (herding `fightRaiders`). Fed or driven
// off they go back down, to come again; killed, walled in or left long enough, it is over.
import { clockAt, cheb, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { greenOf, openNear } from '../build/index.ts';
import { spotOf, stepAlong, walkTo } from '../band/index.ts';
import { addEntity, alive, removeEntity } from '../entity/index.ts';
import { flocksOf, keptOf } from '../flock/index.ts';
import { boutOf } from '../herding/index.ts';
import { reachFrom, findPath, unpack, type Spot } from '../paths/index.ts';
import { storeSpot } from '../raid/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { threatsDue } from '../story/index.ts';
import { meet, settle } from './feed.ts';
import {
  beastDef,
  beastWords,
  breachNow,
  cavebeastsOf,
  denCauses,
  denOf,
  densOf,
} from './tables.ts';

/** The way between the green and a den: the cave tile it comes in by, the mine's mouth (the last
 * tile on the surface), and whether a ladder lies on it. */
export interface WayDown {
  door: Spot;
  mouth: Spot;
  ladder: boolean;
}

/** The way from the green down to den `d` as the miners made it, if there is one now. */
export function wayDown(
  { world, content }: Pick<SystemContext, 'world' | 'content'>,
  d: EntityRow,
): WayDown | undefined {
  const map = world.map;
  const green = greenOf(world);
  const reach = reachFrom(content, map, green);
  const z = d['z'] as number;
  const tiles = d['tiles'] as number[];
  const spot = (i: number) => ({ x: i % map.width, y: Math.floor(i / map.width), z });
  const to = tiles.find((i) => reach(spot(i)));
  const path = to === undefined ? undefined : findPath(content, map, green, spot(to));
  if (!path) return undefined;
  const steps = path.map((n) => unpack(map, n));
  const door = steps.find((s) => s.z === z && tiles.includes(s.y * map.width + s.x))!;
  const shaft = content.terrain.kinds.findIndex(
    (k) => k.id === content.terrain.generator.underground.shaft,
  );
  const ladder = steps.some(
    (s) => s.z > 0 && map.levels[s.z - 1]!.tiles[s.y * map.width + s.x] === shaft,
  );
  return { door, mouth: steps.filter((s) => s.z === 0).at(-1) ?? green, ladder };
}

/** Takes the storyteller's breach: from now they stir, and come up `hungry` days on. */
export function takeBreach(ctx: SystemContext): void {
  const { world } = ctx;
  if (breachNow(world)) return;
  const t = threatsDue(world, 'breach')[0];
  // One line may have opened two caves: the breach comes from the first with a way up.
  for (const d of densOf(world))
    if (t && d['line'] === t['line'] && d['state'] === 'quiet' && begin(ctx, d, t.id)) {
      t['state'] = 'taken';
      return;
    }
}

/** A breach from den `d`, for threat row `threat`; undefined with no way up from it. */
export function begin(ctx: SystemContext, d: EntityRow, threat: number): EntityRow | undefined {
  const { world, content } = ctx;
  const way = wayDown(ctx, d);
  if (!way) return undefined;
  const id = addEntity(world, 'breach', {
    ...{ den: d.id, threat, at: world.tick, state: 'below', sign: 0, up: 0 },
    ...{ due: world.tick + content.below.hungry * TICKS_PER_DAY, mx: way.mouth.x, my: way.mouth.y },
    ...{ hx: 0, hy: 0, hz: 0, x: 0, y: 0, goal: '', came: 0, there: 0, met: 0, off: 0, dug: 0 },
    ...{ fought: 0, ended: '' },
  });
  return (world.entities['breach'] ?? []).find((b) => b.id === id);
}

/** Whoever is on the den's level finds a sign, once. */
export function findSign(ctx: SystemContext, b: EntityRow): void {
  const { world, content } = ctx;
  if (b['sign'] || b['up']) return;
  const d = denOf(world, b);
  const p = alive(world).find((q) => q['z'] === d['z']);
  if (!p) return;
  const def = beastDef(content, d);
  b['sign'] = ctx.emit('below.sign', {
    causes: denCauses(d),
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, sign: def.sign, level: d['z'] as number, first: '1' },
      ...beastWords(def, d['left'] as number),
    },
  });
}

/** By night, once hungry enough: they set out for food, or leave for the deep for good. */
export function comeUp(ctx: SystemContext, b: EntityRow): void {
  const { world, content } = ctx;
  const n = content.below;
  if (world.tick - (b['at'] as number) >= n.deep * TICKS_PER_DAY) return goDeep(ctx, b);
  if (world.tick < (b['due'] as number)) return;
  if (world.tick % 60 || clockAt(world.tick, content.calendar).hour !== n.night.hour) return;
  const d = denOf(world, b);
  const def = beastDef(content, d);
  const way = wayDown(ctx, d);
  if (!way) return;
  const digs = way.ladder && !def.climbs;
  if (digs && !b['dug']) {
    // No ladder will bear it: it digs, and that takes the rest of `ladder` times as long.
    Object.assign(b, { dug: 1, due: world.tick + n.hungry * (n.ladder - 1) * TICKS_PER_DAY });
    return;
  }
  rise(ctx, b, d, way);
}

/** What lives in den `d` comes up now, by the miners' way or its own. */
export function rise(ctx: SystemContext, b: EntityRow, d: EntityRow, by = wayDown(ctx, d)): void {
  if (!by) return;
  const digs = by.ladder && !beastDef(ctx.content, d).climbs;
  if (digs) b['dug'] = 1;
  setOut(ctx, b, d, digs ? above(ctx, d, by) : by.door, by);
}

/** The open ground right above a den, where a beast that dug comes out; else the mouth. */
function above(ctx: SystemContext, d: EntityRow, way: WayDown): Spot {
  const W = ctx.world.map.width;
  const tiles = d['tiles'] as number[];
  const mid = tiles[Math.floor(tiles.length / 2)]!;
  const c = { x: mid % W, y: Math.floor(mid / W) };
  return openNear(ctx, c, 12, greenOf(ctx.world)) ?? way.mouth;
}

/** What they make for: the nearest beast kept (if they eat `beasts`), else the food store. */
function goalOf(
  ctx: SystemContext,
  from: Spot,
  beasts: boolean,
): { at: Spot; goal: 'fold' | 'store' } {
  const { world, content } = ctx;
  const kept = flocksOf(world)
    .flatMap((f) => keptOf(world, f))
    .map(spotOf)
    .filter((s) => s.z === 0)
    .sort((p, q) => cheb(p, from) - cheb(q, from))[0];
  if (kept && beasts) return { at: kept, goal: 'fold' };
  return { at: { ...storeSpot(world, content.life.eat), z: 0 }, goal: 'store' };
}

/** They come out at `from`, making for food: the coming's line, and a row for each. */
function setOut(ctx: SystemContext, b: EntityRow, d: EntityRow, from: Spot, way: WayDown): void {
  const { world, content } = ctx;
  const def = beastDef(content, d);
  const out = from.z ? way.mouth : from;
  const to = goalOf(ctx, out, def.takes.beasts > 0);
  const n = d['left'] as number;
  const words = beastWords(def, n);
  b['up'] = ctx.emit('below.up', {
    causes: [...(b['sign'] ? [b['sign'] as number] : denCauses(d)), b['up'] as number].filter(
      (c) => c > 0,
    ),
    data: {
      ...words,
      ...{
        dug: content.below.words[b['dug'] ? 'dug' : 'undug']!,
        goal: content.below.words[to.goal]!,
      },
      // Its card rises only when no sign did, and no coming before.
      first: b['sign'] || b['up'] ? '' : '1',
      level: d['z'] as number,
    },
  });
  Object.assign(b, {
    ...{ state: 'out', came: world.tick, there: 0, met: 0, off: 0, fought: 0, goal: to.goal },
    ...{
      hx: from.x,
      hy: from.y,
      hz: from.z,
      x: to.at.x,
      y: to.at.y,
      mx: way.mouth.x,
      my: way.mouth.y,
    },
  });
  for (let i = 0; i < n; i += 1) {
    const id = addEntity(world, 'cavebeast', {
      ...{ breach: b.id, name: def.the, x: from.x, y: from.y, z: from.z },
      ...{ state: 'in', hurt: '', path: [], stride: 0 },
    });
    const beast = world.entities['cavebeast']!.find((x) => x.id === id)!;
    const near = openNear(ctx, { x: to.at.x + (i % 3) - 1, y: to.at.y }, 2, greenOf(world));
    if (!near || !walkTo(ctx, beast, near)) walkTo(ctx, beast, to.at);
  }
}

/** A minute's steps; in a fight they come no farther (P8 Slice 10). */
function walkOn(ctx: SystemContext, beasts: readonly EntityRow[]): void {
  if (beasts.some((x) => boutOf(ctx.world, x.id))) return;
  for (const x of beasts) stepAlong(ctx, x, false);
}

/** One minute of a breach with its beasts out: coming in, the fight, feeding, going back. */
export function outMinute(ctx: SystemContext, b: EntityRow): void {
  const { world, content } = ctx;
  const { stay, reach } = content.below.night;
  const beasts = cavebeastsOf(world, b);
  walkOn(ctx, beasts);
  const arrived = beasts.every((x) => !(x['path'] as number[]).length);
  if (b['state'] === 'home') {
    if (arrived || world.tick - (b['there'] as number) >= reach) backBelow(ctx, b, beasts);
    return;
  }
  const met = b['met'] ? undefined : meet(ctx, b);
  if (met === 'on') return;
  if (met) return b['state'] === 'over' ? undefined : goBack(ctx, b);
  if (!b['there']) {
    if (arrived || world.tick - (b['came'] as number) >= reach) b['there'] = world.tick;
    return;
  }
  if (world.tick - (b['there'] as number) < stay) return;
  if (settle(ctx, b)) return;
  if (b['state'] !== 'over') goBack(ctx, b);
}

/** Those left turn back for where they came out. */
function goBack(ctx: SystemContext, b: EntityRow): void {
  const to = { x: b['hx'] as number, y: b['hy'] as number, z: b['hz'] as number };
  Object.assign(b, { state: 'home', there: ctx.world.tick });
  for (const x of cavebeastsOf(ctx.world, b)) {
    x['state'] = 'off';
    walkTo(ctx, x, to);
  }
}

/** They are back in the dark, to come again `back` days on. */
function backBelow(ctx: SystemContext, b: EntityRow, beasts: readonly EntityRow[]): void {
  for (const x of beasts) removeEntity(ctx.world, 'cavebeast', x.id);
  Object.assign(b, {
    state: 'below',
    due: ctx.world.tick + ctx.content.below.back * TICKS_PER_DAY,
  });
}

/** Nothing has kept them here: the cave is empty from now on. */
function goDeep(ctx: SystemContext, b: EntityRow): void {
  const d = denOf(ctx.world, b);
  Object.assign(b, { state: 'over', ended: 'gone' });
  d['state'] = 'empty';
  const known = (b['up'] as number) || (b['sign'] as number);
  if (!known) {
    // Nobody ever knew what it was: only that the cave has gone quiet.
    ctx.emit('below.left', { causes: denCauses(d), data: { level: d['z'] as number } });
    return;
  }
  ctx.emit('below.gone', {
    causes: [known],
    data: {
      level: d['z'] as number,
      ...beastWords(beastDef(ctx.content, d), d['left'] as number),
    },
  });
}
