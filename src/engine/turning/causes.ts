// What a turning point can be drawn from (6U Slice 6, V-285 q4): the turning system reads each
// new ledger line once and keeps, per kind, the newest line that could cause one in table
// `turnCause` (its tick and the ids its mark needs, so the line may be sealed meanwhile). The
// elder's death and a killing ask for one at once.
import type { EngineContent, EntityRow, SimEvent, WorldState } from '../core/index.ts';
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

/** Lines that set households at odds: blows, rivals, a killing. */
const FEUD = new Set([
  'defy.brawled',
  'tavern.brawled',
  'contest.rival',
  'self.lost',
  'dark.killed',
]);

/** The kept cause of kind `k`, if any. */
export const causeOf = (world: WorldState, k: string): EntityRow | undefined =>
  tableOf(world, 'turnCause').find((r) => r['kind'] === k);

function keep(world: WorldState, k: string, e: SimEvent, a = 0, b = 0): void {
  const fields = { line: e.id, at: e.tick, a, b, who: [...(e.actors ?? [])] };
  const row = causeOf(world, k);
  if (row) Object.assign(row, fields);
  else addEntity(world, 'turnCause', { kind: k, ...fields });
}

/** One line: kept as a cause if it is one; the kind it asks for at once, else ''. */
function read(world: WorldState, content: EngineContent, e: SimEvent, elder: number): string {
  const [a = 0, b = 0] = e.actors ?? [];
  if (FEUD.has(e.type) && a && b) {
    keep(world, 'feud', e, a, b);
    return e.type === 'dark.killed' ? 'feud' : '';
  }
  if (e.type === 'health.died' && elder && a === elder) {
    keep(world, 'elder', e, a);
    return 'elder';
  }
  if (e.type === 'lean.gone') {
    const at = content.leans.kinds.findIndex((k) => k.name === e.data['name']);
    keep(world, 'lean', e, at + 1);
  } else if (e.type === 'people.strangerStays' && b) keep(world, 'family', e, a, b);
  else if (e.type === 'colony.trouble') {
    const t = content.colony.troubles.kinds.findIndex((k) => k.id === e.data['kind']);
    keep(world, e.data['kind'] === 'lord' ? 'lord' : 'hard', e, t + 1);
  }
  return '';
}

/** Reads the lines since the last look (state `seen`); the kinds asked for at once, in order.
 * State `elder`: the elder at the last look. */
export function readCauses(
  world: WorldState,
  content: EngineContent,
  state: Record<string, number>,
): string[] {
  const now: string[] = [];
  const fresh = linesAfter(world.log, state['seen'] ?? 0);
  for (const e of fresh) {
    const k = read(world, content, e, state['elder'] ?? 0);
    if (k) now.push(k);
  }
  if (fresh.length) state['seen'] = fresh.at(-1)!.id;
  state['elder'] = elderOf(world);
  return now;
}
