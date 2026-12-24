// The decision card the page shows (Phase 8P Slice 2, V-390): the newest open card, its words and
// plates as the engine reads them now, and the line it answers (for "why?"). Words only; each
// plate carries the lever's own command, which the page sends when time runs again. None while
// the player has set Decisions to Note or Quiet: a card they chose not to stop for never asks.
// On the first morning, with no card open, the founders ask for a promise (8P Slice 5).
import { content } from '../content/index.ts';
import { cardOf, openCards, type WorldState } from '../engine/index.ts';
import type { CardView, StopSettings } from './protocol-time.ts';
import { promiseAsked, warnOf } from './purposeview.ts';

export function cardView(w: WorldState, stops: StopSettings): { card?: CardView } {
  if (stops['cards'] !== 'pause' && stops['cards'] !== 'slow') return {};
  const row = openCards(w).at(-1);
  const card = row && cardOf(w, content, row);
  const about = row?.['about'] as number | undefined;
  if (!card) {
    const asked = promiseAsked(w);
    return asked ? { card: asked } : {};
  }
  const plates = card.plates.map((p) => {
    const { law, setting } = p.command?.kind === 'setLaw' ? p.command.data : {};
    const warn = law && warnOf(w, String(law), String(setting));
    return warn ? { ...p, warn } : p;
  });
  return { card: { ...card, plates, ...(about && { about }) } };
}
