// The town path that holds now, for screens (6E Slice 8) and tests.
import { heldTownPath, type EngineContent, type WorldState } from '../core/index.ts';

/** The town path that holds now (its content entry and the line that began it), if any. */
export const townPathOf = (world: WorldState, content: EngineContent) =>
  heldTownPath(world, content);
