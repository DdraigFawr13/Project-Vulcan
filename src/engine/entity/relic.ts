// Artifacts (P7 Slice 7 part 2, V-354 q3), read as data from engine cunning's `relic` table so the
// systems their gifts bend (a fight's blow, a Gifted's power) need not import it: the old things
// a person holds, and what their items.json `effects` give. Attribute gifts are summed here but
// nothing reads them yet (left for the P7 balance slice).
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';

/** The artifacts person `id` holds. */
export const relicsHeld = (world: WorldState, id: number): EntityRow[] =>
  id ? (world.entities['relic'] ?? []).filter((r) => r['holder'] === id) : [];

/** What `person`'s artifacts give of effect `kind` (`combat` value, an `attribute`'s bonus) in
 * all; for `power`, the greatest one (a Gifted's lift, never added to the stone circle's). */
export function relicGift(
  world: WorldState,
  content: EngineContent,
  person: number,
  kind: 'combat' | 'attribute' | 'power',
  attribute?: string,
): number {
  const gifts = relicsHeld(world, person).flatMap(
    (r) => content.items.find((i) => i.id === r['kind'])?.effects ?? [],
  );
  const of = gifts
    .filter((e) => e.kind === kind && (!attribute || e.attribute === attribute))
    .map((e) => e.value ?? e.bonus ?? 0);
  return kind === 'power' ? Math.max(0, ...of) : of.reduce((a, b) => a + b, 0);
}
