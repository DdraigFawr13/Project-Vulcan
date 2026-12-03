// Turns of life (6U Slice 5, V-282 q1): grown (of age, or came grown), married (a living
// partner), a child born (a child of theirs, living or dead), widowed (a partner died) and old
// (family.json `old.from` per cent of their race's lifespan). The self system keeps the turns each
// person has passed in its state (`life#<id>`, one bit a turn), so a bit new today is a turn of
// life, and an ambition of that turn is taken at once (ambitions.ts).
import type { EngineContent, EntityRow, LifeTurn, WorldState } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import { ageOf, grown } from '../family/index.ts';

export const TURNS: readonly LifeTurn[] = ['grown', 'married', 'child', 'widowed', 'old'];

const LIVING = new Set(['alive', 'outlaw', 'away']);
const DEAD = new Set(['dead', 'buried']);

/** Whether `p` is old: past family.json `old.from` per cent of their race's lifespan. */
export function isOld(world: WorldState, content: EngineContent, p: EntityRow): boolean {
  const race = content.races.find((r) => r.id === p['race']);
  if (!race) return false;
  return ageOf(world, content, p) * 100 >= race.lifespanYears * content.family.old.from;
}

/** The children of `p`, living or not. */
export const childrenOf = (world: WorldState, p: EntityRow): EntityRow[] =>
  (world.entities['person'] ?? []).filter((q) => q['mother'] === p.id || q['father'] === p.id);

/** The turns `p` stands past now, one bit a turn in `TURNS` order. */
function turnsNow(world: WorldState, content: EngineContent, p: EntityRow): number {
  const partner = personOf(world, p['partner']);
  const status = partner?.['status'] as string | undefined;
  const bits = [
    grown(world, content, p),
    !!status && LIVING.has(status),
    childrenOf(world, p).length > 0,
    !!status && DEAD.has(status),
    isOld(world, content, p),
  ];
  return bits.reduce((m, b, i) => (b ? m | (1 << i) : m), 0);
}

/** The turns `p` has ever passed. */
export const turnsOf = (state: Record<string, number>, p: EntityRow): number =>
  state[`life#${p.id}`] ?? 0;

/** Whether `p` has passed `turn`. */
export const passed = (state: Record<string, number>, p: EntityRow, turn: LifeTurn): boolean =>
  (turnsOf(state, p) & (1 << TURNS.indexOf(turn))) !== 0;

/**
 * Notes the turns `p` stands past and returns the latest of those new today (a widowing is never
 * undone by a second wedding: bits only gather). `quiet` (the world's first day) notes them with
 * no turn taken.
 */
export function passTurns(
  state: Record<string, number>,
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
  quiet: boolean,
): LifeTurn | undefined {
  const was = turnsOf(state, p);
  const now = was | turnsNow(world, content, p);
  if (now === was && `life#${p.id}` in state) return undefined;
  state[`life#${p.id}`] = now;
  if (quiet) return undefined;
  const fresh = now & ~was;
  return [...TURNS].reverse().find((t) => (fresh & (1 << TURNS.indexOf(t))) !== 0);
}
