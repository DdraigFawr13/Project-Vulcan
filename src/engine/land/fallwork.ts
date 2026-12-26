// The workings' dangers for miners (6F Slice 6, V-295): a fall is dug through before anything
// else, and work waits where a flood stands.
import { shutNodes } from '../below/index.ts';
import type { EntityRow } from '../core/index.ts';
import { fallsOf, floodedAt } from '../workings/index.ts';
import { besideReachable, pack, reachFrom, unpack } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { spotOf } from '../band/index.ts';
import { takenBy, type Task } from './minetask.ts';

/** Digging through the nearest open fall `p` can get beside that nobody else is on. */
export function fallWork(ctx: SystemContext, p: EntityRow): Task | undefined {
  const { world, content } = ctx;
  const open = fallsOf(world).filter((f) => f['state'] === 'open');
  if (!open.length) return undefined;
  const map = world.map;
  const here = spotOf(p);
  const reach = reachFrom(content, map, here);
  const taken = takenBy(ctx, p);
  let best: EntityRow | undefined;
  let far = Infinity;
  for (const f of open) {
    const at = { x: f['x'] as number, y: f['y'] as number, z: f['z'] as number };
    if (taken.has(pack(map, at)) || floodedAt(world, content, at)) continue;
    if (!besideReachable(world, content, reach, at.y * map.width + at.x, at.z)) continue;
    const d = Math.max(Math.abs(at.x - here.x), Math.abs(at.y - here.y));
    if (d < far) [best, far] = [f, d];
  }
  if (!best) return undefined;
  const at = { x: best['x'] as number, y: best['y'] as number, z: best['z'] as number };
  return {
    ...{ kind: 'tunnel', what: 'fall', plan: 0, target: pack(map, at) },
    ...{ minutes: content.work.mine.dig, causes: [best['line'] as number] },
    ...{ word: 'digging through the fall', good: 'a way through', have: 0, want: 1 },
  };
}

/** Whether a task waits: its tile, or its shaft, is flooded, or a held cave is by the tile. */
export function waits(ctx: SystemContext, t: Pick<Task, 'target' | 'plan'>): boolean {
  const at = t.target >= 0 ? unpack(ctx.world.map, t.target) : { x: -999, y: -999, z: 0 };
  if (floodedAt(ctx.world, ctx.content, at, t.plan)) return true;
  return t.target >= 0 && shutNodes(ctx.world, ctx.content).includes(t.target);
}
