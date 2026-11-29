// What a dark path does to its holder (6E, V-250 to V-253), read as data from engine dark's
// `path` table so the systems it bites (inn's evenings and brawls, defy's taking) need not import
// it: the open path a person walks and the acts of its stages so far. Also `kinOf`, the one rule
// for close kin (a spouse, parent or child), and the hermit's cell (6E Slice 4, engine cell's
// `cell` table) for the systems that bed, warm and count them.
import type { DarkActs, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { personOf } from './rows.ts';

/** The dark path `person` walks now (not ended), if any. */
export const pathOf = (world: WorldState, person: number): EntityRow | undefined =>
  (world.entities['path'] ?? []).find((r) => r['person'] === person && !r['ended']);

/** The acts of the stages `person` has reached on their path, a later stage's over an earlier's. */
export function darkActs(world: WorldState, content: EngineContent, person: number): DarkActs {
  const row = pathOf(world, person);
  const def = row && content.callings.callings.find((c) => c.id === row['path']);
  if (!row || !def) return {};
  const upTo = def.stages.slice(0, (row['stage'] as number) + 1);
  return Object.assign({}, ...upTo.map((s) => s.acts ?? {})) as DarkActs;
}

/** Whether `id` is `p`'s spouse, parent or child. */
export function kinOf(world: WorldState, p: EntityRow, id: number): boolean {
  if (id === p.id || id <= 0) return false;
  if (p['partner'] === id || p['mother'] === id || p['father'] === id) return true;
  const q = personOf(world, id);
  return !!q && (q['mother'] === p.id || q['father'] === p.id);
}

/** The cell `person` has chosen or lives in now (not left), if any. */
export const cellOf = (world: WorldState, person: number): EntityRow | undefined =>
  (world.entities['cell'] ?? []).find((c) => c['person'] === person && !c['ended']);

/** Whether `p` is at their own built cell (they sleep there: warm as in a bed, never homeless). */
export function inCell(world: WorldState, p: EntityRow): boolean {
  const c = cellOf(world, p.id);
  return !!c?.['built'] && c['x'] === p['x'] && c['y'] === p['y'] && p['z'] === 0;
}
