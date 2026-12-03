// The lean system (6U Slice 3, V-276): daily. The land opens a lean (land.ts); its year's tally
// passing the bar makes it due, and the next cart or the reeve carries the word that makes it known
// (tally.ts `carryWord`); each fails its own way (fail.ts); each held plans its small work place
// (works.ts). Owns tables `lean` and `lake`; state holds the tallies (`made:<item>`,
// `sold:<good>`), `quick:<job>`, `lakes` (1 once the lakes are filled) and `looked` (1 once the land was first looked at).
import { clockAt, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { flocksOf } from '../flock/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { springFish, failDaily, woodCheck } from './fail.ts';
import { lakeIndex, landOf } from './land.ts';
import { tallyOf, yearCount } from './tally.ts';
import { fill, LEAN_TABLES, leanDef, leanRow } from './tables.ts';
import { findWords } from './finds.ts';
import { springVisits, underBar } from './quiet.ts';
import { pilgrims } from './pilgrim.ts';
import { leanWorks } from './works.ts';

/** Once: a `lake` row for each lake, full of fish. */
function fillLakes(ctx: SystemContext): void {
  const { world, content } = ctx;
  const at = lakeIndex(world);
  const tiles: number[] = [];
  for (const k of at) if (k >= 0) tiles[k] = (tiles[k] ?? 0) + 1;
  for (const n of tiles) {
    const full = n * content.leans.lake.per;
    addEntity(world, 'lake', { tiles: n, full, fish: full });
  }
  ctx.state['lakes'] = 1;
}

/** The line a lean opening cites: the flock's for wool, else the valley's settling. */
function openCause(ctx: SystemContext, land: string): number {
  const { world } = ctx;
  const flock = land === 'flock' ? (flocksOf(world)[0]?.['line'] as number) : 0;
  const settled = (world.entities['colony'] ?? [])[0]?.['settled'] as number | undefined;
  return flock || settled || world.begunEvent;
}

/** Monthly: each lean whose land the valley has opens, with a line naming the land. */
function openLeans(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const def of content.leans.kinds) {
    if (leanRow(world, def.id)) continue;
    const n = landOf(world, content, def);
    if (n < def.opens.least) continue;
    // Part 2 (V-279): the find it opened from, the ore lean's metal, where the spring lies.
    const find = findWords(world, content, def);
    const land = fill(def.opens.words, { ...find, n, reach: def.opens.reach });
    const line = ctx.emit('lean.opened', {
      causes: [find.line || openCause(ctx, def.opens.land)],
      data: { name: def.name, land },
    });
    const base = tallyOf(world, def.known.count);
    addEntity(world, 'lean', {
      ...{ kind: def.id, state: 'open', was: '', line, at: n, base, last: 0, due: 0 },
      ...{ what: find.what, seen: world.tick, of: 0, once: 0, cause: '', quiet: 0 },
      ...{
        known: 0,
        fail: 0,
        gone: 0,
        since: world.tick,
        low: 0,
        piece: 0,
        asked: 0,
        got: 0,
        tried: 0,
      },
    });
  }
}

/** The year's turn: each lean's tally starts again, last year's kept. */
function newYear(ctx: SystemContext, rows: readonly EntityRow[]): void {
  for (const r of rows) {
    const last = yearCount(ctx.world, ctx.content, r).got;
    const now = tallyOf(ctx.world, leanDef(ctx.content, r['kind'] as string)!.known.count);
    Object.assign(r, { last, base: now });
  }
}

/** A lean whose year's count passed its bar (from year `from`, with `least` living) waits for a
 * cart or the reeve to carry the word. */
function barsPassed(ctx: SystemContext, rows: readonly EntityRow[]): void {
  const { world, content } = ctx;
  const year = clockAt(world.tick, content.calendar).year;
  for (const r of rows) {
    if (r['state'] !== 'open' || (r['due'] as number)) continue;
    const def = leanDef(content, r['kind'] as string)!;
    if (year < (def.known.from ?? 1) || r['quiet'] === year) continue;
    const { got, of } = yearCount(world, content, r);
    if (of < (def.known.least ?? 0)) continue;
    if (got >= def.known.bar) Object.assign(r, { due: Math.max(1, world.tick), got, of });
  }
}

export const leanSystem: System = {
  id: 'lean',
  // Hourly for visits to the holy spring (V-279 q4); the rest at midnight.
  every: 'hour',
  emits: [
    'lean.opened',
    'lean.known',
    'lean.forgotten',
    'lean.failing',
    'lean.recovered',
    'lean.gone',
    'lean.pilgrim',
    'lean.pilgrimTurned',
  ],
  initialState: { lakes: 0, looked: 0, pilgrims: 0 },
  tables: LEAN_TABLES,
  run(ctx) {
    const { world, content, state } = ctx;
    springVisits(ctx);
    if (world.tick % TICKS_PER_DAY) return;
    if (!state['lakes']) fillLakes(ctx);
    const day =
      Math.floor(world.tick / TICKS_PER_DAY) %
      (content.calendar.daysPerMonth * content.calendar.monthsPerYear);
    const rows = world.entities['lean'] ?? [];
    if (day === 0) {
      newYear(ctx, rows);
      underBar(ctx);
      springFish(ctx);
    }
    const month = clockAt(world.tick, content.calendar).day === 1;
    if (month || !state['looked']) {
      state['looked'] = 1;
      openLeans(ctx);
      woodCheck(ctx);
    }
    barsPassed(ctx, world.entities['lean'] ?? []);
    failDaily(ctx);
    pilgrims(ctx);
    leanWorks(ctx, month);
  },
};
