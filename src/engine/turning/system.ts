// The turning system (6U Slice 6, V-285 q4 to q6): hourly it reads the new ledger lines for causes
// (causes.ts); the elder's death or a killing brings its turning point at once. At colony.json
// `turning.hour` each day, once `heap.lines` lines a recap would tell have come since the last
// (V-331) and on a calm day of the storyteller's one clock, by its odds (V-380 q5, amends V-298's
// three-season gap), it draws one kind by weight (stream `storyteller`) from those whose cause in
// the last `recall` days still stands (marks.ts). At most `most` a year; with nothing to draw from, nothing turns. State:
// `seen`, `elder`, `heap`, `last` (the tick of the last, +1), `year` and `count`, and `kin`,
// `kinAt`, `kinFrom` for band strangers.
import { clockAt, TICKS_PER_DAY, type Clock } from '../core/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { calmNow } from '../story/index.ts';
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

/** A day for a turning point (V-380 q5, amends V-298's timing): no quiet spell (the storyteller's
 * clock, and `quiet.days` since the last), then the day's odds, `turning.perYear` a year. */
function calmDay(ctx: SystemContext): boolean {
  const { world, content, state } = ctx;
  const s = content.storyteller;
  const last = state['last'] ?? 0;
  if (last && world.tick - (last - 1) < s.quiet.days * TICKS_PER_DAY) return false;
  if (!calmNow(world, content)) return false;
  const year = content.calendar.daysPerMonth * content.calendar.monthsPerYear;
  return ctx.rng().chance(s.turning.perYear / year);
}

function draw(ctx: SystemContext): void {
  const { world, content } = ctx;
  const open = content.colony.turning.kinds.filter((k) => ready(world, content, k.id));
  if (!open.length || !calmDay(ctx)) return;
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
