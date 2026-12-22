// The decision card the page shows (Phase 8P Slice 2, V-390): the newest open card, its words and
// plates as the engine reads them now, and the line it answers (for "why?"). Words only; each
// plate carries the lever's own command, which the page sends when time runs again.
import { content } from '../content/index.ts';
import { cardOf, openCards, type WorldState } from '../engine/index.ts';
import type { CardView } from './protocol-time.ts';

export function cardView(w: WorldState): { card?: CardView } {
  const row = openCards(w).at(-1);
  const card = row && cardOf(w, content, row);
  return card ? { card } : {};
}
