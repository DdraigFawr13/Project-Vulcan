// The decision cards system (Phase 8P Slice 2, V-390, V-392; docs/DECISION_CARDS.md): each minute,
// after the systems that write the lines, it raises cards from the new lines (raise.ts), so a card
// stops play on the same tick as its line; on the hour it lapses those left open, tells the hungry
// winter's outlook and acts a feud's turning point (act.ts). Commands: `chooseCard` keeps the player's
// answer, `hearSecret` lets the valley hear a dark path. Stream `cards` (a feud's blows).
import { TICKS_PER_HOUR } from '../core/index.ts';
import type { System } from '../sim/index.ts';
import type { Schemas } from '../entity/index.ts';
import { chooseCard, feudActs, hearSecret, winterOutlook } from './act.ts';
import { lapseCards, raiseCards } from './raise.ts';

export const CARD_TABLES: Schemas = {
  /** A card (V-390): its kind (cards.json), the line it answers (`line`), the tick, whom it is
   * about, `state` (`open`, `held` by the limits, `answered`, `lapsed`), the `card.raised` line,
   * the plate chosen and the `card.chosen` line; the title and plates (id to name, JSON) as offered.
   * Held like a memory (V-177). */
  card: {
    ...{ kind: 'text', line: 'event', at: 'int', about: 'entity', state: 'text' },
    ...{ raised: 'event', plate: 'text', answer: 'event', title: 'text', offered: 'text' },
  },
  /** A feud's turning point (its line and its two), acted on `feud.days` later (`done` 1). */
  feud: { line: 'event', a: 'entity', b: 'entity', at: 'int', done: 'int' },
};

export const cardSystem: System = {
  id: 'card',
  every: 'minute',
  stream: 'cards',
  emits: [
    'card.raised',
    'card.chosen',
    'card.heard',
    'card.winter',
    'card.feudDry',
    'tavern.brawled',
  ],
  tables: CARD_TABLES,
  run(ctx) {
    if (ctx.world.tick % TICKS_PER_HOUR === 0) {
      winterOutlook(ctx);
      feudActs(ctx);
      lapseCards(ctx.world, ctx.content);
    }
    raiseCards(ctx);
  },
  commands: { chooseCard, hearSecret },
};
