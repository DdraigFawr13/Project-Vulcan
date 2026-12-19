// The town path system (6E Slice 6, V-321): daily it reads the new ledger lines into its signs
// (signs.ts) and keeps the most and fewest living. On a season's first day, a path that holds is
// looked at for its end once it has held a season (ends.ts), and its leans are given again
// (leans.ts); with none holding, the first path in townpaths.json whose test is met (tests.ts)
// begins: one at a time, each its own test, its line citing the share behind it. A prophecy come
// true while the cult town holds feeds the cult (`town.cultFed`, V-370 q1), not a pilgrim town. A town path
// never sets or locks a law (q5). One that ended waits a year before it can begin again. State: `path` (index + 1, 0 for none), `since`, `line`, `a`,
// `b`, `n0`, `gone0`, `stayed0`, `peak`, `low`, `seen`, `ended<i>`, and the counts signs.ts keeps.
import { clockAt, type TownPathDef } from '../core/index.ts';
import { alive, addEntity, personName, tableOf } from '../entity/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { townName } from '../town/index.ts';
import { endOf } from './ends.ts';
import { behind, lean } from './leans.ts';
import { readSigns, signsSince, TOWNPATH_TABLES } from './signs.ts';
import { creedsOf } from '../faith/index.ts';
import { spanOf, testOf, type Met } from './tests.ts';
import { unpunishedOf } from './world.ts';
import { liveCamp } from '../outlaw/index.ts';

const fill = (text: string, words: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(words[k] ?? ''));

/** A season's first day (the system runs at midnight). */
function seasonStart(ctx: SystemContext): boolean {
  const { content, world } = ctx;
  const c = clockAt(world.tick, content.calendar);
  const per = content.calendar.monthsPerYear / content.calendar.seasons.length;
  return c.day === 1 && c.month % per === 0;
}

function begin(ctx: SystemContext, i: number, d: TownPathDef, met: Met): void {
  const { world, content, state } = ctx;
  const n = alive(world).length;
  Object.assign(state, { path: i + 1, since: world.tick, a: met.a ?? 0, b: met.b ?? 0, n0: n });
  Object.assign(state, { gone0: state['goneAll'] ?? 0, stayed0: state['stayedAll'] ?? 0, low: n });
  state['dead0'] = state['deadAll'] ?? 0;
  const share = behind(world, content, d, state, met.ids);
  const why = fill(d.why, met.words);
  const of = fill(content.townpaths.shares[d.behind] ?? '', { n: share.n, of: share.of });
  const line = ctx.emit('town.path', {
    causes: [...new Set(met.causes.filter((l) => l > 0))].sort((x, y) => y - x),
    data: {
      town: townName(world, content),
      epithet: d.epithet,
      why,
      share: of,
      lean: d.lean,
      path: d.id,
    },
  });
  state['line'] = line;
  // Its why and share kept on the row for the town page once the line is sealed (6E Slice 8).
  addEntity(world, 'townPath', { path: d.id, line, at: world.tick, ended: 0, why, share: of });
  lean(ctx, d, state);
}

function end(ctx: SystemContext, d: TownPathDef): boolean {
  const { world, content, state } = ctx;
  if (world.tick - state['since']! < spanOf(content).season) return false;
  const e = endOf(world, content, d, state);
  if (!e) return false;
  const words = { ...e.words, a: '', b: '' };
  if (d.test === 'feud') Object.assign(words, behindNames(ctx));
  const line = ctx.emit('town.pathEnded', {
    causes: [state['line']!, ...e.causes.filter((l) => l > 0)].sort((x, y) => y - x),
    data: {
      town: townName(world, content),
      epithet: d.epithet,
      why: fill(d.ends[e.kind] ?? e.kind, words),
      path: d.id,
    },
  });
  const row = tableOf(world, 'townPath').find((r) => r['line'] === state['line']);
  if (row) row['ended'] = line;
  // Begun again only on fresh ground: the peak starts over, and the path waits a year.
  const i = content.townpaths.paths.indexOf(d);
  Object.assign(state, { path: 0, line: 0, a: 0, b: 0, peak: alive(world).length });
  state[`ended${i}`] = world.tick;
  return true;
}

/** V-370 q1: a prophecy come true while the cult town holds, or in the year before it began (the
 * prophet's own, most often), feeds the cult, not a pilgrim town: its sign is kept as `fed` (the
 * pilgrim test never reads it) and the cult takes the line. */
function feedCult(ctx: SystemContext, d: TownPathDef): void {
  const { world, content, state } = ctx;
  for (const r of signsSince(world, 'foretold', state['since']! - spanOf(content).year)) {
    r['kind'] = 'fed';
    const sect = creedsOf(world).find((c) => c.id === state['a']);
    ctx.emit('town.cultFed', {
      causes: [r['line'] as number, state['line']!].filter((l) => l > 0).sort((x, y) => y - x),
      actors: [r['a'] as number],
      data: {
        ...{ town: townName(world, content), name: r['name'] as string, what: r['what'] as string },
        sect: (sect?.['name'] as string) ?? d.epithet,
      },
    });
  }
}

/** The feud's two by name, for its end line. */
function behindNames(ctx: SystemContext): Record<string, string> {
  const name = (id: number) => personName(ctx.world, id, 'someone');
  return { a: name(ctx.state['a']!), b: name(ctx.state['b']!) };
}

function season(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const paths = content.townpaths.paths;
  const held = paths[(state['path'] ?? 0) - 1];
  if (held) {
    if (!end(ctx, held)) lean(ctx, held, state);
    return;
  }
  const year = spanOf(content).year;
  for (const [i, d] of paths.entries()) {
    const ended = state[`ended${i}`];
    if (ended !== undefined && world.tick - ended < year) continue;
    const met = testOf(world, content, d, state);
    if (met) return begin(ctx, i, d, met);
  }
}

export const townPathSystem: System = {
  id: 'townpath',
  every: 'day',
  emits: ['town.path', 'town.pathEnded', 'town.cultFed'],
  tables: TOWNPATH_TABLES,
  refs: ['line', 'goneLine', 'stayedLine', 'deadLine', 'unpunished'],
  // Test mode only (V-041; 6E Slice 8): the hard town begins now, if no path holds, so the screen
  // check sees the town's way under the clock.
  commands: {
    holdWay: (ctx, _command, cause) => {
      const paths = ctx.content.townpaths.paths;
      const i = paths.findIndex((d) => d.id === 'hard');
      const words = { setting: 'the stocks', faction: 'a test' };
      if (!ctx.state['path'] && i >= 0) begin(ctx, i, paths[i]!, { words, causes: [cause] });
    },
  },
  run(ctx) {
    const { world, content, state } = ctx;
    readSigns(world, content, state);
    // Part 2: when an outlaws' camp was found (the free valley's shelter), and a killer left
    // unpunished, which the lord reads as data at his visit.
    const camp = liveCamp(world);
    if (!camp?.['known']) delete state['campAt'];
    else state['campAt'] ??= world.tick;
    Object.assign(state, unpunishedOf(world, content));
    const n = alive(world).length;
    state['peak'] = Math.max(state['peak'] ?? 0, n);
    if (state['path']) state['low'] = Math.min(state['low'] ?? n, n);
    const held = content.townpaths.paths[(state['path'] ?? 0) - 1];
    if (held?.test === 'cult') feedCult(ctx, held);
    if (seasonStart(ctx)) season(ctx);
  },
};
