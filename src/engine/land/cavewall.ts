// Walling caves up (P8 Slice 7, V-434 q3): under the Caves order Wall up, a miner takes a cave's
// gap at a time: fetches the stone, stands outside it and lays the wall; under Leave open again
// they take the walls down and the stone is had back. Nobody is walled in: a cave's walls wait
// while anyone is inside or beyond it.
import {
  denOf,
  layWall,
  orderLine,
  someoneInside,
  takeWall,
  wallRows,
  wallShort,
} from '../below/index.ts';
import { cheb, type EntityRow } from '../core/index.ts';
import { layAround, people, same, spotOf, walkTo, worked } from '../band/index.ts';
import { reachableStacks } from '../crafts/index.ts';
import { loadOf, takeFrom } from '../goods/index.ts';
import { reachFrom, unpack } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { practiseMining, stop, type Task } from './minetask.ts';
import { fetchUp } from './shaft.ts';

/** The stone `p` holds and can reach. */
function stoneFor(ctx: SystemContext, p: EntityRow): number {
  const { item } = ctx.content.below.wall;
  const held = loadOf(ctx.world, p.id);
  const own = held?.['kind'] === item ? (held['count'] as number) : 0;
  return reachableStacks(ctx, p, item).reduce((n, s) => n + (s.item['count'] as number), own);
}

/** The nearest cave wall for `p` to lay or take down that nobody else is on. */
export function wallWork(ctx: SystemContext, p: EntityRow): Task | undefined {
  const { world, content } = ctx;
  const rows = wallRows(world);
  if (!rows.length) return undefined;
  const { wall, words } = content.below;
  const busy = new Set(
    people(world)
      .filter((q) => q.id !== p.id && q['job'] === 'mine' && q['task'] === 'wall')
      .map((q) => q['plan'] as number),
  );
  const here = spotOf(p);
  const reach = reachFrom(content, world.map, here);
  const next = rows
    .filter((r) => !busy.has(r.row.id))
    .map((r) => ({ ...r, at: unpack(world.map, r.from) }))
    .filter((r) => reach(r.at))
    .filter((r) => r.row['state'] === 'take' || !someoneInside(world, content, denOf(world, r.row)))
    .sort((a, b) => cheb(a.at, here) - cheb(b.at, here) || a.row.id - b.row.id)[0];
  if (!next) return undefined;
  const up = next.row['state'] === 'plan';
  const have = up ? stoneFor(ctx, p) : 0;
  if (up && have < wall.count) {
    // Said only when no other is on a wall with the stone that was here.
    if (!busy.size) wallShort(ctx, have);
    return undefined;
  }
  const key = up ? 'wall' : 'unwall';
  return {
    ...{ kind: 'wall', what: 'cave', plan: next.row.id, target: -1, minutes: wall.minutes },
    causes: [orderLine(world)].filter((l) => l > 0),
    ...{ word: words[`${key}.task`]!, good: words[`${key}.good`]!, have: 0, want: 1 },
  };
}

/** One minute at a cave wall; 'done' once it is laid or taken down. */
export function walling(ctx: SystemContext, p: EntityRow): boolean | 'done' {
  const { world, content } = ctx;
  const { wall } = content.below;
  const next = wallRows(world).find((r) => r.row.id === p['plan']);
  if (!next) return stop(ctx, p);
  const { row } = next;
  const up = row['state'] === 'plan';
  if (up && someoneInside(world, content, denOf(world, row))) return stop(ctx, p);
  const held = loadOf(world, p.id);
  if (up && (held?.['kind'] !== wall.item || (held['count'] as number) < wall.count))
    return fetchUp(ctx, p, wall.item, wall.count);
  const at = unpack(world.map, next.from);
  if (!same(spotOf(p), at)) return walkTo(ctx, p, at) || stop(ctx, p);
  p['work'] = (p['work'] as number) - 1;
  worked(ctx, p, content.work.mine.job);
  practiseMining(ctx, p);
  if ((p['work'] as number) > 0) return true;
  if (up) {
    takeFrom(world, held!, wall.count);
    layWall(ctx, p, row);
  } else layAround(ctx, wall.item, wall.count, at, takeWall(ctx, p, row));
  return 'done';
}
