// What a turning point can be drawn from (6U Slice 6, V-285 q4): the turning system reads each
// new ledger line once and keeps, per kind, the newest line that could cause one in table
// `turnCause` (its tick and the ids its mark needs, so the line may be sealed meanwhile). Which
// lines feed which kind, and which ask for one at once (the elder's death, a killing), are the
// kinds' content entries (V-318).
import type { EngineContent, EntityRow, SimEvent, TurningKind, WorldState } from '../core/index.ts';
import { elderOf } from '../colony/index.ts';
import { addEntity, tableOf, type Schemas } from '../entity/index.ts';
import { linesAfter } from '../log/index.ts';

export const TURNING_TABLES: Schemas = {
  /** The newest cause of each kind: its line, tick, the ids or content index its mark needs (`a`,
   * `b`) and who it touched (`who`); `line` 0 once a turning point used it. */
  turnCause: { kind: 'text', line: 'event', at: 'int', a: 'int', b: 'int', who: 'ints' },
  /** Each turning point: its kind, line, the cause it cited and its tick. */
  turning: { kind: 'text', line: 'event', cause: 'event', at: 'int' },
};

/** The kept cause of kind `k`, if any. */
export const causeOf = (world: WorldState, k: string): EntityRow | undefined =>
  tableOf(world, 'turnCause').find((r) => r['kind'] === k);

function keep(world: WorldState, k: string, e: SimEvent, a = 0, b = 0): void {
  const fields = { line: e.id, at: e.tick, a, b, who: [...(e.actors ?? [])] };
  const row = causeOf(world, k);
  if (row) Object.assign(row, fields);
  else addEntity(world, 'turnCause', { kind: k, ...fields });
}

/** Whether line `e` may be kind `k`'s cause: one of its `from` lines or, with `blows`, a fight;
 * a trouble's line only of its `troubles` (V-318: kinds are content, not code). */
function feeds(content: EngineContent, k: TurningKind, e: SimEvent): boolean {
  const blows = k.blows && content.colony.turning.blows.includes(e.type);
  if (!blows && !k.from?.includes(e.type)) return false;
  return e.type !== 'colony.trouble' || !k.troubles || k.troubles.includes(String(e.data['kind']));
}

/** Keeps `e` as kind `k`'s cause as its mark needs it; false when the line does not fit. */
function keepAs(
  world: WorldState,
  content: EngineContent,
  k: TurningKind,
  e: SimEvent,
  elder: number,
): boolean {
  const [a = 0, b = 0] = e.actors ?? [];
  const index = (list: readonly { id?: string; name?: string }[], v: unknown, by: 'id' | 'name') =>
    list.findIndex((x) => x[by] === v) + 1;
  if ((k.mark === 'feud' || k.mark === 'family') && !(a && b)) return false;
  if (k.mark === 'elder' && !(elder && a === elder)) return false;
  if (k.mark === 'lean') keep(world, k.id, e, index(content.leans.kinds, e.data['name'], 'name'));
  else if (k.mark === 'hard' || k.mark === 'lord')
    keep(world, k.id, e, index(content.colony.troubles.kinds, e.data['kind'], 'id'));
  else keep(world, k.id, e, a, b);
  return true;
}

/** One line: kept as the first kind's cause it fits; the kind it asks for at once, else ''. */
function read(world: WorldState, content: EngineContent, e: SimEvent, elder: number): string {
  for (const k of content.colony.turning.kinds)
    if (feeds(content, k, e) && keepAs(world, content, k, e, elder))
      return k.now?.includes(e.type) ? k.id : '';
  return '';
}

/** Event types a recap would tell (importance at least `least`), per content. */
const told = new WeakMap<EngineContent, Set<string>>();
function toldOf(content: EngineContent, least: number): Set<string> {
  let set = told.get(content);
  if (!set) {
    set = new Set(content.events.filter((e) => (e.importance ?? 0) >= least).map((e) => e.id));
    told.set(content, set);
  }
  return set;
}

/** Reads the lines since the last look (state `seen`); the kinds asked for at once, in order.
 * State `elder`: the elder at the last look; `heap`: the lines a recap would tell since the last
 * turning point (V-330). */
export function readCauses(
  world: WorldState,
  content: EngineContent,
  state: Record<string, number>,
): string[] {
  const now: string[] = [];
  const fresh = linesAfter(world.log, state['seen'] ?? 0);
  const story = toldOf(content, content.colony.turning.heap.importance);
  for (const e of fresh) {
    if (story.has(e.type)) state['heap'] = (state['heap'] ?? 0) + 1;
    const k = read(world, content, e, state['elder'] ?? 0);
    if (k) now.push(k);
  }
  if (fresh.length) state['seen'] = fresh.at(-1)!.id;
  state['elder'] = elderOf(world);
  return now;
}
