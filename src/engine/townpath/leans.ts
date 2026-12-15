// Who stands behind a town path and what it leans (6E Slice 6, V-321 q5): never a law set or
// locked. Each season it holds, the grown-ups behind it gain its `mark` memory (laws.json settings
// weigh some of them) and each living child its `child` memory, kept for years, so a child grown in
// it holds its belief (V-251 q7: a child is never harmed or targeted by one). The hush (no faction
// against its law) and the stops (kin following) are read as data by colony and band.
import type { EngineContent, EntityRow, TownPathDef, WorldState } from '../core/index.ts';
import { alive, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { addMemory, memoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { housesOf, spanOf } from './tests.ts';
import { holdersOf } from './world.ts';

/** The living, grown or not. */
const living = (world: WorldState, content: EngineContent, isGrown: boolean): EntityRow[] =>
  alive(world).filter((p) => grown(world, content, p) === isGrown);

/** Those behind `d` among the grown-ups (state `a`, `b`: the feud's two, the cult's creed;
 * `peak`; `ids`: who saw or agreed). */
export function behind(
  world: WorldState,
  content: EngineContent,
  d: TownPathDef,
  st: Record<string, number>,
  ids: readonly number[] = [],
): { n: number; of: number } {
  const all = living(world, content, true);
  if (d.behind === 'gone') return { n: st['peak']! - alive(world).length, of: st['peak']! };
  if (d.behind === 'cult') return { n: holdersOf(world, content, st['a']!).length, of: all.length };
  if (d.behind === 'actors')
    return { n: all.filter((p) => ids.includes(p.id)).length, of: all.length };
  if (d.behind === 'houses') {
    const h = housesOf(world, st['a']!, st['b']!) ?? [[], []];
    return {
      n: all.filter((p) => h[0].includes(p.id) || h[1].includes(p.id)).length,
      of: all.length,
    };
  }
  if (d.behind === 'law') {
    const keeps = tableOf(world, 'answer').filter(
      (r) => r['law'] === d.law && r['answer'] === 'obeys',
    );
    return { n: all.filter((p) => keeps.some((r) => r['person'] === p.id)).length, of: all.length };
  }
  const t = content.colony.troubles.kinds.find((k) => k.id === d.trouble);
  const mems = new Set(t?.memories ?? []);
  const felt = all.filter((p) =>
    memoriesOf(world, p.id).some((m) => mems.has(m['memory'] as string)),
  );
  return { n: felt.length, of: all.length };
}

/** The feud's other side for person `id`, or 0 when they are of neither house. */
function otherSide(world: WorldState, st: Record<string, number>, id: number): number {
  const h = housesOf(world, st['a']!, st['b']!);
  if (h?.[0].includes(id)) return st['b']!;
  if (h?.[1].includes(id)) return st['a']!;
  return 0;
}

/** Who gains the mark: the feud's two houses, the lawless town's grown-ups who took nothing this
 * year, else every grown-up. */
function marked(ctx: SystemContext, d: TownPathDef, st: Record<string, number>): EntityRow[] {
  const { world, content } = ctx;
  const all = living(world, content, true);
  if (d.test === 'feud') return all.filter((p) => otherSide(world, st, p.id));
  if (d.test !== 'lawless') return all;
  const from = world.tick - spanOf(content).year;
  const took = new Set(
    tableOf(world, 'townSign')
      .filter((r) => r['kind'] === 'take' && (r['at'] as number) >= from)
      .map((r) => r['a'] as number),
  );
  return all.filter((p) => !took.has(p.id));
}

/** The season's leans: the mark to those it touches and the child's memory to each child. */
export function lean(ctx: SystemContext, d: TownPathDef, st: Record<string, number>): void {
  const { world, content } = ctx;
  const line = st['line']!;
  const about = (id: number) => (d.test === 'feud' ? otherSide(world, st, id) : 0);
  if (d.mark) for (const p of marked(ctx, d, st)) addMemory(ctx, p.id, d.mark, line, about(p.id));
  if (!d.child) return;
  for (const p of living(world, content, false)) {
    if (d.test === 'feud' && !about(p.id)) continue;
    addMemory(ctx, p.id, d.child, line, about(p.id));
  }
}
