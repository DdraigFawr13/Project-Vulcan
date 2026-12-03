// Living with the river (6F Slice 3, V-287 q1, q2): the hour after a flood tops (weather
// `river.ts` state `top`), everyone in the valley `seasons.living.seen` years or older holds the
// `flood` memory citing it, unless they already remember a higher one; the flood's height over the
// banks is kept in a `floodMark` row. Homes and stores keep off corridor ground the highest flood
// any living grown-up remembers reached (siting pays `living.below` to stand there, so it builds
// below only when nothing above is free within reach), with a line naming the flood and who
// remembers it. When the last grown-up who saw a flood dies, nobody keeps its line: no special case.
import { yearNow, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import { ageOf, grown } from '../family/index.ts';
import { addMemory, heldMemoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { corridorOf } from '../weather/index.ts';
import { loseBridges } from './bridgelost.ts';
import type { FloodNote, Rect } from './way.ts';

export const FLOODLINE_TABLES: Schemas = {
  /** A flood that topped: its `weather.floodTop` line, cm it stood over the banks, its year. */
  floodMark: { line: 'event', over: 'int', year: 'int' },
};

const marksOf = (world: WorldState): EntityRow[] => world.entities['floodMark'] ?? [];
const markOf = (world: WorldState, line: unknown): EntityRow | undefined =>
  marksOf(world).find((m) => m['line'] === line);

/** The flood a person remembers (their `flood` memory's mark), if any. */
function seenBy(world: WorldState, content: EngineContent, p: EntityRow): EntityRow | undefined {
  const id = content.seasons.living.memory;
  const m = heldMemoriesOf(world, p.id).find((r) => r['memory'] === id);
  return m && markOf(world, m['line']);
}

/** Each person's remembered flood line, from one pass over the memory table. */
function linesHeld(world: WorldState, content: EngineContent): Map<number, unknown> {
  const id = content.seasons.living.memory;
  const out = new Map<number, unknown>();
  for (const m of world.entities['memory'] ?? [])
    if (m['memory'] === id) out.set(m['person'] as number, m['line']);
  return out;
}

/** The highest flood a living grown-up remembers, and the eldest of them, else undefined. */
export function rememberedFlood(world: WorldState, content: EngineContent): FloodNote | undefined {
  let best: { mark: EntityRow; p: EntityRow } | undefined;
  const held = linesHeld(world, content);
  if (!held.size) return undefined;
  for (const p of world.entities['person'] ?? []) {
    if (!held.has(p.id) || p['status'] !== 'alive' || !grown(world, content, p)) continue;
    const mark = markOf(world, held.get(p.id));
    if (!mark) continue;
    const higher = !best || (mark['over'] as number) > (best.mark['over'] as number);
    const same = best && mark.id === best.mark.id;
    const elder = same && (p['born'] as number) < (best!.p['born'] as number);
    if (higher || elder) best = { mark, p };
  }
  if (!best) return undefined;
  const { mark, p } = best;
  return {
    ...{ below: false, line: mark['line'] as number, over: mark['over'] as number },
    ...{ who: p['name'] as string, year: mark['year'] as number },
  };
}

/** The remembered flood (none when nobody grown remembers one) and a test of whether a footprint
 * has ground under its line. */
export interface Kept {
  note?: FloodNote;
  below: (r: Rect) => boolean;
}

export function keptAbove(world: WorldState, content: EngineContent): Kept {
  const note = rememberedFlood(world, content);
  if (!note) return { below: () => false };
  const map = world.map;
  const over = corridorOf(content, map).over;
  const low = (x: number, y: number) => {
    const o = over[y * map.width + x]!;
    return o >= 0 && o < note.over;
  };
  const below = (r: Rect) => {
    for (let y = r.y; y < r.y + r.h; y += 1)
      for (let x = r.x; x < r.x + r.w; x += 1) if (low(x, y)) return true;
    return false;
  };
  return { note, below };
}

/** The note for a site chosen from `found` (as `{flood}` to spread on it): below the line when it is, above when a site below
 * would have won but for the line, else none. */
export function noteFor(
  kept: Kept,
  found: readonly { score: number; below: boolean }[],
  pick: { score: number; below: boolean },
  penalty: number,
): { flood?: FloodNote } {
  if (!kept.note) return {};
  if (pick.below) return { flood: { ...kept.note, below: true } };
  const moved = found.some((f) => f.below && f.score - penalty < pick.score);
  return moved ? { flood: kept.note } : {};
}

/** The line saying a building was sited by a remembered flood (`what`: "the new cottage"). */
export function floodNote(ctx: SystemContext, note: FloodNote, what: string, line: number): void {
  ctx.emit(note.below ? 'build.floodBelow' : 'build.floodAbove', {
    causes: [line, note.line],
    data: { who: note.who, year: note.year, what },
  });
}

/** Each hour: a flood that has topped since the last look is marked, remembered and may carry
 * off a bridge. */
export function seeFlood(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const w = world.systems['weather'];
  const top = w?.['top'] ?? 0;
  if (!top || top === state['topSeen']) return;
  state['topSeen'] = top;
  const over = w!['peak']! - content.seasons.river.bank;
  addEntity(world, 'floodMark', { line: top, over, year: yearNow(world, content) });
  const { memory, seen } = content.seasons.living;
  for (const p of world.entities['person'] ?? []) {
    if (p['status'] !== 'alive' || ageOf(world, content, p) < seen) continue;
    const had = seenBy(world, content, p);
    if (had && (had['over'] as number) >= over) continue;
    addMemory(ctx, p.id, memory, top);
  }
  loseBridges(ctx, top, over);
}
