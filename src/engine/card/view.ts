// The cards as the page and headless checks read them (Phase 8P Slice 2): the open cards, newest
// last, and one card's words and plates now.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { tableOf } from '../entity/index.ts';
import { findEvent } from '../log/index.ts';
import { kindFor } from './raise.ts';
import { wordsOf, type CardWords } from './plates.ts';

export const openCards = (world: WorldState): EntityRow[] =>
  tableOf(world, 'card').filter((r) => r['state'] === 'open');

/** Card `row`'s words and plates as they stand now, with its id and line. */
export function cardOf(
  world: WorldState,
  content: EngineContent,
  row: EntityRow,
): (CardWords & { id: number; line: number }) | undefined {
  const e = findEvent(world.log, row['line'] as number);
  const def = e && kindFor(content, e);
  if (!e || !def) return undefined;
  return { ...wordsOf(world, content, def, e), id: row.id, line: e.id };
}
