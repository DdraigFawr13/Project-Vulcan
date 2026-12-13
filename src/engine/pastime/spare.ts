// What a grown-up's spare time went to, season by season (6U Slice 8, V-290 q2): the minutes of
// each pastime and what it brought in (fish, hares, carvings and those given away), kept as the
// people system's state keys `spare:<season>:<person>:<kind>` (minutes) and `…:<kind>:got` and
// `…:<kind>:gave`. Only this season's and the last are kept: older keys go the first minute a new
// season is counted. Read by the worker's Spare time block; no rule reads it.
import { clockAt, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The season's number since the start. */
const seasonOf = (world: WorldState, content: EngineContent): number => {
  const c = clockAt(world.tick, content.calendar);
  return c.year * content.calendar.seasons.length + c.season;
};

/** Drops the keys of seasons before the last, once a season. */
function roll(ctx: SystemContext, s: number): void {
  const { state } = ctx;
  if (state['spare@'] === s) return;
  state['spare@'] = s;
  for (const k of Object.keys(state)) {
    const m = /^spare:(\d+):/.exec(k);
    if (m && Number(m[1]) < s - 1) delete state[k];
  }
}

/** One spare minute of `p`'s at `kind`, or (`what`) `n` brought in by it. */
export function spareTally(
  ctx: SystemContext,
  p: EntityRow,
  kind: string,
  what: '' | 'got' | 'gave' = '',
  n = 1,
): void {
  const s = seasonOf(ctx.world, ctx.content);
  roll(ctx, s);
  const key = `spare:${s}:${p.id}:${kind}${what ? `:${what}` : ''}`;
  ctx.state[key] = (ctx.state[key] ?? 0) + n;
}

/** Last season's spare time of `person`: each pastime's minutes and what it brought in, the most
 * minutes first. */
export function spareOf(
  world: WorldState,
  content: EngineContent,
  person: number,
): { kind: string; minutes: number; got: number; gave: number }[] {
  const state = world.systems['people'] ?? {};
  const prefix = `spare:${seasonOf(world, content) - 1}:${person}:`;
  const by = new Map<string, { kind: string; minutes: number; got: number; gave: number }>();
  for (const [k, v] of Object.entries(state)) {
    if (!k.startsWith(prefix)) continue;
    const [kind = '', what = 'minutes'] = k.slice(prefix.length).split(':');
    const row = by.get(kind) ?? { kind, minutes: 0, got: 0, gave: 0 };
    row[what === 'got' || what === 'gave' ? what : 'minutes'] += v;
    by.set(kind, row);
  }
  return [...by.values()].sort((a, b) => b.minutes - a.minutes || (a.kind < b.kind ? -1 : 1));
}
