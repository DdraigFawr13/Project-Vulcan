// Opening a dark path (6E Slice 1, V-250 q3, V-251 q6, V-253): every callings.json `every`
// days at `hour`, each grown-up on no path is held against every dark path's opening (its first
// stage's bar, the same tests as a calling's). Passing every test, they start. Missing one test
// that is not `must` (the history, or the means), they may start on luck (`dark.luck` in 100, the
// `paths` stream). After `dark.quiet` days with no dark line, at most once in `dark.season`
// days, the storyteller nudges: whoever comes closest starts. Neither luck nor the nudge waives a
// `must` test, and no child is ever looked at.
import { list, TICKS_PER_DAY, type CallingDef, type EntityRow } from '../core/index.ts';
import { byTrust, measure, type Measure, type Seen } from '../calling/index.ts';
import { addEntity, alive, pathOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { findEvent } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { darkDefs, pathsOf, secretOf } from './tables.ts';

const MOST_CAUSES = 3;
const HOW: Record<string, string> = { history: '', luck: ', as luck would have it', nudge: '' };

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
): void {
  const { world } = ctx;
  const words = m.filter((x) => x.pass && x.word).map((x) => x.word);
  const line = ctx.emit('dark.opened', {
    causes: causesOf(ctx, p, m),
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, path: def.id, sign: def.stages[0]!.sign },
      ...{ why: list(words), how: HOW[how] ?? '', secret: secretOf(undefined) },
    },
  });
  addEntity(world, 'path', {
    ...{ person: p.id, path: def.id, stage: 0, since: world.tick, line, opened: line, how },
    ...{ fed: world.tick, feedLine: line, known: 0, seen: 0, rich: 0, ended: 0, end: '' },
    about: aboutOf(ctx, m),
  });
  ctx.state['quiet'] = world.tick;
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

interface Near {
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

/** The day's look at the openings: history first, then luck, then the nudge. */
export function openDay(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const d = content.callings.dark;
  const s: Seen = { world, content, state, trust: byTrust(world, content) };
  const near: Near[] = [];
  let opened = false;
  for (const p of alive(world)) {
    if (!grown(world, content, p) || pathOf(world, p.id)) continue;
    for (const def of darkDefs(content)) {
      const { m, missed } = standing(s, def, p);
      if (missed === -1) open(ctx, def, p, m, 'history');
      else if (missed >= 0 && ctx.rng().int(100) < d.luck) open(ctx, def, p, m, 'luck');
      else {
        if (missed >= 0) near.push({ def, p, m });
        continue;
      }
      opened = true;
      break;
    }
  }
  const quiet = world.tick - (state['quiet'] ?? 0) >= d.quiet * TICKS_PER_DAY;
  const season = world.tick - (state['nudged'] ?? -Infinity) >= d.season * TICKS_PER_DAY;
  if (opened || !quiet || !season) return;
  // The nudge: whoever comes closest, the one whose passed tests weigh most (ties to the lower id).
  const best = near
    .filter((n) => !pathOf(world, n.p.id))
    .sort(
      (a, b) =>
        b.m.filter((x) => x.pass).length - a.m.filter((x) => x.pass).length || a.p.id - b.p.id,
    )[0];
  if (!best) return;
  open(ctx, best.def, best.p, best.m, 'nudge');
  state['nudged'] = world.tick;
}
