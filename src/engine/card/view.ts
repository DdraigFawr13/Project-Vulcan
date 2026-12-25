// The cards as the page and headless checks read them (Phase 8P Slice 2): the open cards, newest
// last, and one card's words and plates now.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { tableOf } from '../entity/index.ts';
import { findEvent } from '../log/index.ts';
import { cap } from './fields.ts';
import { kindFor } from './raise.ts';
import { wordsOf, type CardWords } from './plates.ts';

export const openCards = (world: WorldState): EntityRow[] =>
  tableOf(world, 'card').filter((r) => r['state'] === 'open');

/** Whether line `id` would have raised a card but for the limits (one a week, a season's rest): the
 * page shows it as an ordinary alert (V-390, V-406). */
export const heldLine = (world: WorldState, id: number): boolean =>
  tableOf(world, 'card').some((r) => r['line'] === id && r['state'] === 'held');

/** Card `row`'s words and plates as they stand now, with its id and line. */
export function cardOf(
  world: WorldState,
  content: EngineContent,
  row: EntityRow,
): (CardWords & { id: number; line: number }) | undefined {
  const e = findEvent(world.log, row['line'] as number);
  const def = e && kindFor(content, e);
  if (!e || !def) return undefined;
  // A name may open with "the" ("the shrine of ..."); in the ledger the title stands mid-sentence.
  const words = wordsOf(world, content, def, e);
  return { ...words, title: cap(words.title), id: row.id, line: e.id };
}
