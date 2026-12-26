// The storyteller (P8 Slice 4, V-380): every hour it reads the new ledger lines for the one clock
// (a death starts a breather; a turning point, a flood into homes or a death a quiet spell); at
// `storyteller.hour` each day it rolls the day's odds (odds.ts) on its own stream and, on a hit,
// draws one threat kind whose cause stands now (a hostile neighbour for a raid). It writes no line
// of its own: a drawn threat is a `threat` row for the kind's own system to take and tell, citing
// its cause; one not taken in `wait` days lapses. Turning points ask `calmNow` (turning system).
import {
  clockAt,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { addEntity, tableOf, type Schemas } from '../entity/index.ts';
import { linesAfter } from '../log/index.ts';
import { hostileOf } from '../region/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { kindWeight, oddsNow } from './odds.ts';

export const STORY_TABLES: Schemas = {
  /** A threat drawn (V-380): its kind, cause (the neighbour, the record's reason kind and line,
   * cited through the settling line `line`), the tick drawn and `state`: `due`, `taken`, `lapsed`. */
  threat: {
    ...{ kind: 'text', neighbour: 'text', reason: 'text', record: 'text' },
    ...{ line: 'event', at: 'int', state: 'text' },
  },
};

/** The threats drawn and not yet taken or lapsed, of `kind` if given (for a threat's own system). */
export const threatsDue = (world: WorldState, kind?: string): EntityRow[] =>
  tableOf(world, 'threat').filter((t) => t['state'] === 'due' && (!kind || t['kind'] === kind));

/** Reads the new lines: deaths and the quiet spell's lines (state `seen`, `death`, `quiet`). */
function readLines(ctx: SystemContext): void {
  const s = ctx.content.storyteller;
  const fresh = linesAfter(ctx.world.log, ctx.state['seen'] ?? 0);
  for (const e of fresh) {
    if (s.deaths.includes(e.type)) ctx.state['death'] = e.tick + 1;
    if (s.quiet.lines.includes(e.type)) ctx.state['quiet'] = e.tick + 1;
  }
  if (fresh.length) ctx.state['seen'] = fresh.at(-1)!.id;
}

/** A dry spell with thatch standing and no snow lying on it (fire, V-383). */
function dryNow(world: WorldState, content: EngineContent) {
  const w = world.systems['weather'];
  const thatch = tableOf(world, 'house').some(
    (h) =>
      h['state'] === 'built' &&
      h['roof'] === 'thatch' &&
      !world.map.snowLie[(h['y'] as number) * world.map.width + (h['x'] as number)],
  );
  if (!thatch || (w?.['dryRun'] ?? 0) < content.blaze.dry) return [];
  return [{ neighbour: '', kind: 'dry', line: '', settled: w?.['spell'] ?? 0 }];
}

/** A kind's cause standing now (V-380 "a kind is chosen only if its cause stands"), else none. */
function causeOf(world: WorldState, content: EngineContent, cause: string) {
  if (cause === 'dry') return dryNow(world, content);
  const settled = (tableOf(world, 'colony')[0]?.['settled'] as number) ?? 0;
  if (!settled) return [];
  // A neighbour broken or forbidden by the lord raids no more for a while (raid `raidBar`, V-381).
  const bars = tableOf(world, 'raidBar').filter((b) => (b['until'] as number) > world.tick);
  const hostile = hostileOf(world.seed, content).map((h) => ({ ...h, settled }));
  // A village refused in need often enough (the asks' `regard` rows, read as data, V-399).
  const { raid, raided } = content.asks.visit;
  const refused = tableOf(world, 'regard')
    .filter((r) => (r['refused'] as number) >= raid)
    .map((r) => {
      const neighbour = r['place'] as string;
      const line = raided
        .replace('{place}', neighbour)
        .replace('{count}', String(r['refused'] as number));
      return { neighbour, kind: 'refused', line, settled: r['refusal'] as number };
    });
  return [...hostile, ...refused].filter((h) => !bars.some((b) => b['neighbour'] === h.neighbour));
}

/** How much likelier a cause is for having been paid tribute in the last `lured.years` (V-381). */
function lureOf(world: WorldState, content: EngineContent, neighbour: string): number {
  const l = content.storyteller.lured;
  const year = content.calendar.daysPerMonth * content.calendar.monthsPerYear * TICKS_PER_DAY;
  const paid = tableOf(world, 'raid').some(
    (r) =>
      r['neighbour'] === neighbour &&
      r['ended'] === 'paid' &&
      world.tick - (r['at'] as number) < l.years * year,
  );
  return paid ? l.times : 1;
}

/** Rolls the day's odds; on a hit, one kind by weight among those whose cause stands. */
function draw(ctx: SystemContext): void {
  const { world, content } = ctx;
  const s = content.storyteller;
  const year = content.calendar.daysPerMonth * content.calendar.monthsPerYear;
  const open = s.kinds
    .map((k) => {
      const causes = causeOf(world, content, k.cause).map(
        (c) => [c, lureOf(world, content, c.neighbour)] as const,
      );
      // A neighbour paid before comes likelier, and lifts the kind's odds by its part of them.
      const lift = causes.reduce((n, [, by]) => n + by, 0) / Math.max(1, causes.length);
      return { k, causes, w: kindWeight(world, content, k) * lift };
    })
    .filter((o) => o.causes.length && o.w > 0);
  const all = s.kinds.reduce((n, k) => n + k.weight, 0);
  const share = open.reduce((n, o) => n + o.w, 0) / all;
  if (!open.length || !ctx.rng().chance((oddsNow(world, content) * share) / year)) return;
  const o = ctx.rng().weighted(open.map((x) => [x, x.w] as const));
  const c = ctx.rng().weighted(o.causes);
  addEntity(world, 'threat', {
    ...{ kind: o.k.id, neighbour: c.neighbour, reason: c.kind, record: c.line },
    ...{ line: c.settled, at: world.tick, state: 'due' },
  });
  ctx.state['threat'] = world.tick + 1;
}

/** Threats no system took in `wait` days lapse. */
function lapse(world: WorldState, content: EngineContent): void {
  const wait = content.storyteller.wait * TICKS_PER_DAY;
  for (const t of threatsDue(world))
    if (world.tick - (t['at'] as number) >= wait) t['state'] = 'lapsed';
}

export const storySystem: System = {
  id: 'story',
  every: 'hour',
  stream: 'danger',
  tables: STORY_TABLES,
  run(ctx) {
    readLines(ctx);
    if (clockAt(ctx.world.tick, ctx.content.calendar).hour !== ctx.content.storyteller.hour) return;
    lapse(ctx.world, ctx.content);
    draw(ctx);
  },
};
