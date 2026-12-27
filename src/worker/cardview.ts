// The decision card the page shows (Phase 8P Slice 2, V-390): the oldest open card (any other is asked once it is
// answered: `more`), its words and
// plates as the engine reads them now, and the line it answers (for "why?"). Words only; each
// plate carries the lever's own command, which the page sends when time runs again. None while
// the player has set Decisions to Note or Quiet: a card they chose not to stop for never asks.
// On the first morning, with no card open, the founders ask for a promise (8P Slice 5).
import { content } from '../content/index.ts';
import {
  cardOf,
  dragonOf,
  openCards,
  standsAt,
  wallsOrdered,
  type WorldState,
} from '../engine/index.ts';
import type { CardView, StopSettings } from './protocol-time.ts';
import { promiseAsked, warnOf } from './purposeview.ts';

/** Where the lever of a plate's command stands; none for one that is not set to a level. */
function standing(
  w: WorldState,
  command: CardView['plates'][number]['command'],
): string | undefined {
  const { law, good, kind } = command?.data ?? {};
  if (command?.kind === 'setLaw') return standsAt(w, content, 'law', String(law));
  if (command?.kind === 'setStock') return standsAt(w, content, 'stock', String(good));
  if (command?.kind === 'setBuild') return standsAt(w, content, 'build', String(kind));
  if (command?.kind === 'setCaves') return wallsOrdered(w) ? 'wall' : 'open';
  return undefined;
}

export function cardView(w: WorldState, stops: StopSettings): { card?: CardView } {
  if (stops['cards'] !== 'pause' && stops['cards'] !== 'slow') return {};
  const [row, next] = openCards(w);
  const card = row && cardOf(w, content, row);
  // A dragon's card is about the dragon: found on the map while it waits.
  const about = (row?.['kind'] === 'dragon' ? dragonOf(w)?.id : row?.['about']) as
    number | undefined;
  if (!card) {
    const asked = promiseAsked(w);
    return asked ? { card: asked } : {};
  }
  const plates = card.plates.map((p) => {
    const { law, setting } = p.command?.kind === 'setLaw' ? p.command.data : {};
    const warn = law && warnOf(w, String(law), String(setting));
    const at = standing(w, p.command);
    return { ...p, ...(at !== undefined && { at }), ...(warn && { warn }) };
  });
  return { card: { ...card, plates, ...(about && { about }), ...(next && { more: true }) } };
}
