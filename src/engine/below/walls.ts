// Walling caves up (V-434 q3): the Caves order, the one lever here, is a standing order for the
// miners: Leave open (the start) or Wall up. Under Wall up every cave with something in it is
// walled, a gap at a time (land `cavewall.ts` does the work); the walls come down again when the
// order goes back. A beast that is out is never walled out, and nobody is walled in: the last
// stones wait while anyone is inside or beyond.
import { alive, addEntity, removeEntity } from '../entity/index.ts';
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { layerOf, setTile, tileKind } from '../map/index.ts';
import { pack } from '../paths/index.ts';
import { refuse, type SystemContext } from '../sim/index.ts';
import { cutOff, gapsOf, heldGround } from './dens.ts';
import {
  beastsOut,
  breachNow,
  denOf,
  densOf,
  knownWords,
  caveWalls,
  wallsOrdered,
} from './tables.ts';

const wallsAt = (world: WorldState, d: EntityRow): EntityRow[] =>
  caveWalls(world).filter((w) => w['den'] === d.id);

/** The `setCaves {order}` lever: `wall` or `open`. */
export function setCaves(
  ctx: SystemContext,
  data: Readonly<Record<string, unknown>>,
  cause: number,
): void {
  const { content, state } = ctx;
  const to = content.below.row.settings.find((s) => s.id === data['order']);
  if (!to) return refuse(ctx, 'setCaves', 'no such order', cause);
  const wall = to.id === 'wall' ? 1 : 0;
  if ((state['wall'] ?? 0) === wall) return;
  Object.assign(state, { wall, short: 0 });
  state['order'] = ctx.emit('below.order', {
    causes: [cause],
    data: { what: content.below.words[`order.${to.id}`]! },
  });
  planWalls(ctx);
}

/** The caves with something in them that no wall shuts, their own or another cave's. */
export const openDens = (world: WorldState, content: EngineContent): EntityRow[] =>
  densOf(world).filter((d) => d['state'] === 'quiet' && !cutOff(world, content, d));

/** What walling every open cave takes: gaps still open, in how many caves, and the stone. */
export function wallNeed(
  world: WorldState,
  content: EngineContent,
): { gaps: number; caves: number; stone: number } {
  const each = openDens(world, content)
    .map((d) => openGaps(world, content, d))
    .filter((n) => n > 0);
  const gaps = each.reduce((n, g) => n + g, 0);
  return { gaps, caves: each.length, stone: gaps * content.below.wall.count };
}

/** "one gap", or for several caves "the 7 gaps of 2 caves": the order walls them all. */
export const gapWords = (gaps: number, caves: number): string =>
  caves > 1 ? `the ${gaps} gaps of ${caves} caves` : gaps === 1 ? 'one gap' : `${gaps} gaps`;

/** The gaps a cave has now, whether or not the order to wall it stands. */
function openGaps(world: WorldState, content: EngineContent, d: EntityRow): number {
  const planned = wallsAt(world, d).filter((w) => w['state'] === 'plan').length;
  return planned || gapsOf(world, content, d).length;
}

/** Hourly, and when the order is given: the walls each cave wants, or those to come down. */
export function planWalls(ctx: SystemContext): void {
  const { world, content } = ctx;
  const wall = wallsOrdered(world);
  for (const d of densOf(world)) {
    if (d['state'] === 'empty') {
      // Killed or gone with walls half up: nothing to shut in, so they come down.
      unplan(ctx, d);
      continue;
    }
    if (!wall) unplan(ctx, d);
    else if (d['state'] === 'walled') keepUp(world, d);
    else if (d['state'] === 'quiet' && !beastsOut(world)) plan(ctx, d, gapsOf(world, content, d));
  }
}

/** The walls of `d` still to build are dropped, and those up are to be taken down. */
function unplan(ctx: SystemContext, d: EntityRow): void {
  for (const w of wallsAt(ctx.world, d)) {
    if (w['state'] === 'plan') removeEntity(ctx.world, 'cavewall', w.id);
    else w['state'] = 'take';
  }
}

/** The order came back before the walls of `d` were down: they stay up. */
function keepUp(world: WorldState, d: EntityRow): void {
  for (const w of wallsAt(world, d)) if (w['state'] === 'take') w['state'] = 'up';
}

/** One wall row for each gap of `d`; a gap that closed by itself loses its row. */
function plan(ctx: SystemContext, d: EntityRow, gaps: { tile: number; from: number }[]): void {
  const { world } = ctx;
  const W = world.map.width;
  const at = (w: EntityRow) => (w['y'] as number) * W + (w['x'] as number);
  keepUp(world, d);
  const rows = wallsAt(world, d);
  for (const w of rows)
    if (w['state'] === 'plan' && !gaps.some((g) => g.tile === at(w)))
      removeEntity(world, 'cavewall', w.id);
  for (const g of gaps) {
    if (rows.some((w) => at(w) === g.tile && w['state'] === 'plan')) continue;
    addEntity(world, 'cavewall', {
      ...{ den: d.id, x: g.tile % W, y: Math.floor(g.tile / W), z: d['z'] as number },
      ...{ ox: g.from % W, oy: Math.floor(g.from / W), state: 'plan', line: 0 },
    });
  }
}

/** Whether anyone is in the cave of `d` or beyond it, or below it by a way down in there. */
export function someoneInside(world: WorldState, content: EngineContent, d: EntityRow): boolean {
  const map = world.map;
  const z = d['z'] as number;
  const { inside } = heldGround(world, content, z);
  const { stairsDown, stairs, shaft } = content.terrain.generator.underground;
  const down = [stairsDown, stairs, shaft].map((k) => tileKind(content, k));
  const layer = layerOf(map, z)!;
  const deeper = [...inside].some((i) => down.includes(layer.tiles[i]!));
  return alive(world).some(
    (p) =>
      (p['z'] === z && inside.has((p['y'] as number) * map.width + (p['x'] as number))) ||
      (deeper && (p['z'] as number) > z),
  );
}

/** `p` lays the wall of row `w`: the last one shuts the cave, and ends a breach from it. */
export function layWall(ctx: SystemContext, p: EntityRow, w: EntityRow): void {
  const { world, content, state } = belowOf(ctx);
  const d = densOf(world).find((x) => x.id === w['den'])!;
  const data = { name: p['name'] as string, level: w['z'] as number };
  const line = ctx.emit('below.wallLaid', {
    causes: [state['order'] ?? 0, p['took'] as number].filter((c) => c > 0),
    actors: [p.id],
    data,
  });
  const kind = tileKind(content, content.below.wall.kind);
  setTile(ctx, w['x'] as number, w['y'] as number, kind, line, w['z'] as number);
  Object.assign(w, { state: 'up', line });
  if (gapsOf(world, content, d).length) return;
  d['state'] = 'walled';
  // A breach from this cave is over, and one from a cave whose only way up led through it.
  const breach = breachNow(world);
  const stirring = breach && denOf(world, breach);
  const over =
    stirring && (stirring.id === d.id || cutOff(world, content, stirring)) ? breach : undefined;
  const mine = stirring?.id === d.id ? breach : undefined;
  const shut = ctx.emit('below.walled', {
    causes: [line, (mine?.['sign'] as number) || (d['line'] as number)],
    actors: [p.id],
    data: { ...data, ...knownWords(world, content, d) },
  });
  if (over) Object.assign(over, { state: 'over', ended: 'walled' });
  state['shut'] = shut;
}

/** `p` takes down the wall of row `w`; the first down opens the cave again. */
export function takeWall(ctx: SystemContext, p: EntityRow, w: EntityRow): number {
  const { world, content, state } = belowOf(ctx);
  const d = densOf(world).find((x) => x.id === w['den'])!;
  const at = [w['x'] as number, w['y'] as number] as const;
  const line = ctx.emit('below.wallTaken', {
    causes: [state['order'] ?? 0, w['line'] as number].filter((c) => c > 0),
    actors: [p.id],
    data: { name: p['name'] as string, level: w['z'] as number },
  });
  const cave = content.terrain.generator.underground.caves.kind;
  setTile(ctx, ...at, tileKind(content, cave), line, w['z'] as number);
  removeEntity(world, 'cavewall', w.id);
  if (d['state'] === 'walled') {
    d['state'] = 'quiet';
    ctx.emit('below.opened', {
      causes: [line],
      data: { level: d['z'] as number, ...knownWords(world, content, d) },
    });
  }
  return line;
}

/** Too little stone within reach for the next wall: said once an order. */
export function wallShort(ctx: SystemContext, have: number): void {
  const { world, content, state } = belowOf(ctx);
  if (state['short'] === state['order']) return;
  const { gaps, caves, stone } = wallNeed(world, content);
  ctx.emit('below.wallShort', {
    causes: [state['order'] ?? 0].filter((c) => c > 0),
    data: { stone, have, gaps: gapWords(gaps, caves) },
  });
  state['short'] = state['order'] ?? 0;
}

/** The context with this system's own state, for work done in the people system's round. */
const belowOf = (ctx: SystemContext) => ({
  ...ctx,
  state: (ctx.world.systems['below'] ??= {}),
});

/** The wall rows someone could work on now, planned or to come down, with the node worked from. */
export const wallRows = (world: WorldState) =>
  beastsOut(world)
    ? []
    : caveWalls(world)
        .filter((w) => w['state'] === 'plan' || w['state'] === 'take')
        .map((row) => ({
          row,
          from: pack(world.map, {
            x: row['ox'] as number,
            y: row['oy'] as number,
            z: row['z'] as number,
          }),
        }));

/** The line of the order the miners work under. */
export const orderLine = (world: WorldState): number => world.systems['below']?.['order'] ?? 0;
