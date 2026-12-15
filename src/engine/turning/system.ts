// The turning system (6U Slice 6, V-285 q4 to q6): hourly it reads the new ledger lines for causes
// (causes.ts); the elder's death or a killing brings its turning point at once. At colony.json
// `turning.hour` each day, `gap` seasons after the last and once `heap.lines` lines a recap would
// tell have come since it (V-331: the valley's own happenings set the day, not the calendar), it
// draws one kind by weight (stream `storyteller`) from those whose cause in the last `recall` days
// still stands (marks.ts). At most `most` a year; with nothing to draw from, nothing turns. State:
// `seen`, `elder`, `heap`, `last` (the tick of the last, +1), `year` and `count`, and `kin`,
// `kinAt`, `kinFrom` for band strangers.
import { clockAt, TICKS_PER_DAY, type Clock } from '../core/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { readCauses, TURNING_TABLES } from './causes.ts';
import { ready, turn } from './marks.ts';

/** This year's count, started again at a new year. */
function counted(ctx: SystemContext, c: Clock): number {
  if (ctx.state['year'] !== c.year) Object.assign(ctx.state, { year: c.year, count: 0 });
  return ctx.state['count'] ?? 0;
}

function turned(ctx: SystemContext, k: string): boolean {
  const line = turn(ctx, k);
  if (!line) return false;
  ctx.state['count'] = (ctx.state['count'] ?? 0) + 1;
  ctx.state['last'] = ctx.world.tick + 1;
  ctx.state['heap'] = 0;
  return true;
}

/** Each day at the hour, once enough has happened since the last (V-331). */
function due(ctx: SystemContext, c: Clock): boolean {
  const t = ctx.content.colony.turning;
  return c.hour === t.hour && (ctx.state['heap'] ?? 0) >= t.heap.lines;
}

function draw(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const t = content.colony.turning;
  const season =
    (content.calendar.daysPerMonth * content.calendar.monthsPerYear) /
    content.calendar.seasons.length;
  const last = state['last'] ?? 0;
  if (last && world.tick - (last - 1) < t.gap * season * TICKS_PER_DAY - TICKS_PER_DAY) return;
  const open = t.kinds.filter((k) => ready(world, content, k.id));
  if (!open.length) return;
  const k = ctx.rng().weighted(open.map((x) => [x, x.weight] as const));
  turned(ctx, k.id);
}

export const turningSystem: System = {
  id: 'turning',
  every: 'hour',
  stream: 'storyteller',
  emits: ['turning.point'],
  tables: TURNING_TABLES,
  refs: ['kin'],
  run(ctx) {
    const { world, content } = ctx;
    const c = clockAt(world.tick, content.calendar);
    const now = readCauses(world, content, ctx.state);
    for (const k of now)
      if (counted(ctx, c) < content.colony.turning.most && ready(world, content, k)) turned(ctx, k);
    if (due(ctx, c) && counted(ctx, c) < content.colony.turning.most) draw(ctx);
  },
};
