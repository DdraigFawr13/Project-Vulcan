// The decision card the page shows (Phase 8P Slice 2, V-390): the newest open card, its words and
// plates as the engine reads them now, and the line it answers (for "why?"). Words only; each
// plate carries the lever's own command, which the page sends when time runs again. None while
// the player has set Decisions to Note or Quiet: a card they chose not to stop for never asks.
import { content } from '../content/index.ts';
import { cardOf, openCards, type WorldState } from '../engine/index.ts';
import type { CardView, StopSettings } from './protocol-time.ts';

export function cardView(w: WorldState, stops: StopSettings): { card?: CardView } {
  if (stops['cards'] !== 'pause' && stops['cards'] !== 'slow') return {};
  const row = openCards(w).at(-1);
  const card = row && cardOf(w, content, row);
  const about = row?.['about'] as number | undefined;
  return card ? { card: { ...card, ...(about && { about }) } } : {};
}
