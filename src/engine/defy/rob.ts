// The grave-robber (6E Slice 7, V-327): at defy.json `rob.hour`, someone on a path whose stage
// `rob`s (callings.json, engine entity `dark.ts`), due one and awake, opens the nearest grave a robber could
// (build `robbable`: goods in, never a child's or a cairn) and takes what was laid there as a
// stash (`rob.item`, held, state `hid`), which the pedlar's cart buys (market `fence.ts`). Anyone
// awake who can see the grave catches them, heard at the moot as a thief (`caught`, act `robbed`).
import { list, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { robbable } from '../build/index.ts';
import { alive, darkActs, pathOf, personOf, moveItem, entityOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { layItem } from '../goods/index.ts';
import { lawlessFold } from '../log/index.ts';
import { seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { caught } from './acts.ts';

/** Whether `p` is due to rob a grave tonight: a stage that robs, and `every` days since the last. */
function due(ctx: SystemContext, p: EntityRow): boolean {
  const rob = darkActs(ctx.world, ctx.content, p.id).rob;
  if (!rob || p['doing'] === 'sleep' || !grown(ctx.world, ctx.content, p)) return false;
  const last = ctx.state[`rob#${p.id}`];
  return last === undefined || ctx.world.tick - last >= rob.every * TICKS_PER_DAY;
}

/** The grave nearest `p` (the first dug, on a tie). */
const nearest = (p: EntityRow, graves: EntityRow[]): EntityRow | undefined => {
  const d = (g: EntityRow) =>
    Math.max(
      Math.abs((g['x'] as number) - (p['x'] as number)),
      Math.abs((g['y'] as number) - (p['y'] as number)),
    );
  return [...graves].sort((a, b) => d(a) - d(b) || a.id - b.id)[0];
};

/** `p` opens grave `g` and takes its goods. */
function robGrave(ctx: SystemContext, p: EntityRow, g: EntityRow): void {
  const { world, content } = ctx;
  const dead = personOf(world, g['person']);
  const goods = String(g['goods'] ?? '')
    .split('|')
    .filter(Boolean);
  const line = ctx.emit('defy.robbed', {
    causes: [g['buried'] as number, (pathOf(world, p.id)?.['line'] as number) ?? 0].filter(
      (l) => l > 0,
    ),
    actors: [p.id, ...(dead ? [dead.id] : [])],
    data: {
      ...{ name: p['name'] as string, dead: String(dead?.['name'] ?? 'someone') },
      goods: list(goods),
      fold: lawlessFold(world),
    },
  });
  g['robbed'] = line;
  ctx.state[`rob#${p.id}`] = world.tick;
  const spot = { x: p['x'] as number, y: p['y'] as number, z: p['z'] as number };
  const stash = layItem(
    world,
    { kind: content.defy.rob.item, count: g['worth'] as number, ...spot, made: line },
    { owner: p.id, state: 'hid' },
  );
  const item = entityOf(world, 'item', stash);
  if (item) moveItem(item, { holder: p.id });
  // The digging is seen at the grave: whoever is awake and could see someone standing there.
  const at: EntityRow = { ...p, x: g['x'] as number, y: g['y'] as number, z: 0 };
  const saw = seenBy(world, content, at).filter((q) => q.id !== p.id);
  if (!saw.length) return;
  g['robber'] = p.id;
  caught(ctx, p, 'robbed', saw, line, { count: g['worth'] as number });
}

/** Each hour: at `rob.hour`, every robber due one opens a grave, while any is left. */
export function robs(ctx: SystemContext, hour: number): void {
  if (hour !== ctx.content.defy.rob.hour) return;
  for (const p of alive(ctx.world)) {
    if (!due(ctx, p)) continue;
    const g = nearest(p, robbable(ctx.world));
    if (!g) return;
    robGrave(ctx, p, g);
  }
}
