// The town path that holds now, for screens (6E Slice 8) and tests.
import type { EngineContent, TownPathDef, WorldState } from '../core/index.ts';

/** The town path that holds now (its content entry and the line that began it), if any. */
export function townPathOf(
  world: WorldState,
  content: EngineContent,
): { def: TownPathDef; line: number; since: number } | undefined {
  const st = world.systems['townpath'];
  const def = content.townpaths.paths[(st?.['path'] ?? 0) - 1];
  return def && { def, line: st!['line'] ?? 0, since: st!['since'] ?? 0 };
}
