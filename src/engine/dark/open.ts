// Opening a dark path (6E Slice 1, V-250 q3, V-251 q6, V-253): every callings.json `every`
// days at `hour`, each grown-up on no path is held against every dark path's opening (its first
// stage's bar, the same tests as a calling's). Passing every test, they start. Missing one test
// that is not `must` (the history, or the means), they may start on luck (`dark.luck` in 100, the
// `paths` stream). The storyteller's nudge is a turning point now (6U Slice 6, V-285 q6): when
// one is drawn, whoever comes closest starts (`pushPath`). Neither luck nor the nudge waives a
// `must` test, and no child is ever looked at.
import {
  list,
  TICKS_PER_DAY,
  type CallingDef,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { byTrust, measure, type Measure, type Seen } from '../calling/index.ts';
import { addEntity, alive, pathOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { findEvent } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { meansOf } from './means.ts';
import { darkDefs, pathsOf, secretOf } from './tables.ts';

const MOST_CAUSES = 3;
const HOW: Record<string, string> = {
  ...{ history: '', luck: ', as luck would have it', nudge: '' },
  came: ', and came to the valley already on it',
};

/** The lines behind `m` that the ledger still holds, else `p`'s arrival. */
export function causesOf(ctx: SystemContext, p: EntityRow, m: readonly Measure[]): number[] {
  const { world } = ctx;
  const known = (id: number) => !!(findEvent(world.log, id) ?? findEvent(world.stubs, id));
  const cites = [...new Set(m.map((x) => x.cite).filter((c) => c > 0 && known(c)))];
  return cites.length ? cites.slice(0, MOST_CAUSES) : [p['arrived'] as number];
}

/** `p` starts on `def`, `how` it came; the line cites what lay behind it. */
export function open(
  ctx: SystemContext,
  def: CallingDef,
  p: EntityRow,
  m: readonly Measure[],
  how: string,
): number {
  const { world } = ctx;
  const words = m.filter((x) => x.pass && x.word).map((x) => x.word);
  const means = meansOf(def.id, p);
  const line = ctx.emit('dark.opened', {
    causes: causesOf(ctx, p, m),
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, path: def.id, sign: def.stages[0]!.sign },
      ...{ why: list(words), how: HOW[how] ?? '', means },
      secret: `${means && ` ${means}`}${secretOf(undefined)}`,
    },
  });
  addEntity(world, 'path', {
    ...{ person: p.id, path: def.id, stage: 0, since: world.tick, line, opened: line, how },
    ...{ fed: world.tick, feedLine: line, known: 0, seen: 0, rich: 0, ended: 0, end: '' },
    about: aboutOf(ctx, m),
  });
  return line;
}

/** Whom the opening's memory is about (the slanderer's victim), 0 for none. */
function aboutOf(ctx: SystemContext, m: readonly Measure[]): number {
  const grownUp = (id: number) => {
    const q = personOf(ctx.world, id);
    return !!q && grown(ctx.world, ctx.content, q);
  };
  return m.find((x) => x.pass && x.about && grownUp(x.about))?.about ?? 0;
}

const walked = (world: SystemContext['world'], p: EntityRow, def: CallingDef): boolean =>
  pathsOf(world).some((r) => r['person'] === p.id && r['path'] === def.id);

export interface Near {
  def: CallingDef;
  p: EntityRow;
  m: Measure[];
}

/** How `p` stands against `def`'s opening: every test passed, or the one missed if only one
 * and not `must`. */
function standing(s: Seen, def: CallingDef, p: EntityRow): { m: Measure[]; missed: number } {
  const bar = def.stages[0]?.bar ?? [];
  // A path walked once is never walked again (6E: others take it up).
  if (walked(s.world, p, def)) return { m: [], missed: -2 };
  const m = bar.map((t) => measure(s, p, t));
  const fails = m.flatMap((x, i) => (x.pass ? [] : [i]));
  if (!bar.length) return { m, missed: -2 };
  if (!fails.length) return { m, missed: -1 };
  const one = fails.length === 1 && !bar[fails[0]!]!.must;
  return { m, missed: one ? fails[0]! : -2 };
}

/** A newcomer who came already on a path (band `onpath.ts`, 6E Slice 6 part 2) starts on it once
 * they have stayed and are grown; the line cites the line they came under. */
function cameOnPath(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const p of alive(world)) {
    if (!p['onPath'] || !grown(world, content, p) || pathOf(world, p.id)) continue;
    const k = content.strangers.onPath.kinds.find((x) => x.id === p['onPath']);
    const def = darkDefs(content).find((d) => d.id === k?.path);
    const why = p['onPathWhy'] as string;
    const cite = (p['stranger'] as number) || (p['sent'] as number);
    if (def) open(ctx, def, p, [{ pass: true, score: 0, word: why, skill: '', cite }], 'came');
    Object.assign(p, { onPath: '', onPathWhy: '' });
  }
}

/** The day's look at the openings: newcomers already on a path, then history, then luck. A
 * path opened by history or luck opens for nobody else for `dark.apart` days (6E balance: three
 * grave-robbers on one day, cowards in waves). */
export function openDay(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const d = content.callings.dark;
  cameOnPath(ctx);
  const s: Seen = { world, content, state, trust: byTrust(world, content) };
  const key = (def: CallingDef) => `opened:${def.id}`;
  const shut = (def: CallingDef) =>
    state[key(def)] !== undefined && world.tick - state[key(def)]! < d.apart * TICKS_PER_DAY;
  for (const p of alive(world)) {
    if (!grown(world, content, p) || pathOf(world, p.id)) continue;
    for (const def of darkDefs(content)) {
      if (shut(def)) continue;
      const { m, missed } = standing(s, def, p);
      if (missed === -1) open(ctx, def, p, m, 'history');
      else if (missed >= 0 && ctx.rng().int(100) < d.luck) open(ctx, def, p, m, 'luck');
      else continue;
      state[key(def)] = world.tick;
      break;
    }
  }
}

/** Whoever comes closest to a path's opening, one test short and that not `must`: the one whose
 * passed tests weigh most, ties to the lower id. Reads the dark system's state as data. */
export function nearestPath(world: WorldState, content: EngineContent): Near | undefined {
  const s: Seen = {
    ...{ world, content, state: world.systems['dark'] ?? {} },
    trust: byTrust(world, content),
  };
  const near: Near[] = [];
  for (const p of alive(world)) {
    if (!grown(world, content, p) || pathOf(world, p.id)) continue;
    for (const def of darkDefs(content)) {
      const { m, missed } = standing(s, def, p);
      if (missed >= 0) near.push({ def, p, m });
    }
  }
  const passed = (n: Near) => n.m.filter((x) => x.pass).length;
  return near.sort((a, b) => passed(b) - passed(a) || a.p.id - b.p.id)[0];
}

/** A turning point's push (V-285 q6): the nearest starts on their path; its line, else 0. */
export function pushPath(ctx: SystemContext): number {
  const best = nearestPath(ctx.world, ctx.content);
  return best ? open(ctx, best.def, best.p, best.m, 'nudge') : 0;
}
