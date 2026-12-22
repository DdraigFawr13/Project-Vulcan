// The decision cards system (Phase 8P Slice 2, V-390, V-392; docs/DECISION_CARDS.md): each minute,
// after the systems that write the lines, it raises cards from the new lines (raise.ts), so a card
// stops play on the same tick as its line; on the hour it lapses those left open, tells the hungry
// winter's outlook and acts a feud's turning point (act.ts). Commands: `chooseCard` keeps the player's
// answer, `hearSecret` lets the valley hear a dark path. Stream `cards` (a feud's blows).
import { TICKS_PER_HOUR } from '../core/index.ts';
import type { System } from '../sim/index.ts';
import { tableOf, type Schemas } from '../entity/index.ts';
import { findEvent } from '../log/index.ts';
import { chooseCard, feudActs, hearSecret, winterOutlook } from './act.ts';
import { followCame, pruneCame } from './came.ts';
import { lapseCards, raiseCards } from './raise.ts';

export const CARD_TABLES: Schemas = {
  /** A card (V-390): its kind (cards.json), the line it answers (`line`), the tick, whom it is
   * about, `state` (`open`, `held` by the limits, `answered`, `lapsed`), the `card.raised` line,
   * the plate chosen and the `card.chosen` line; the title and plates (id to name, JSON) as offered.
   * Held like a memory (V-177). */
  card: {
    ...{ kind: 'text', line: 'event', at: 'int', about: 'entity', state: 'text' },
    ...{ raised: 'event', plate: 'text', answer: 'event', title: 'text', offered: 'text' },
    lever: 'text',
    ...{
      chosen: 'int',
      until: 'int',
      undone: 'int',
      undoneYou: 'int',
      came: 'int',
      best: 'event',
      bestAlert: 'int',
    },
  },
  /** A line followed from a law's setting (`owner` `l<law>`) (Slice 3, V-395): its depth,
   * whether it carries the root on (`pass`), its kind and tick. */
  came: { owner: 'text', line: 'event', depth: 'int', pass: 'int', type: 'text', at: 'int' },
  /** The same for a choice (`owner` `c<card>`), held while followed, so "why?" from a late
   * result still walks back to the card. */
  cameCard: { owner: 'text', line: 'event', depth: 'int', pass: 'int', type: 'text', at: 'int' },
  /** The first counted line of each kind from a root (a law's: this year's): held, so "Because
   * you chose" and the Laws sheet's results keep their words. */
  cameFirst: { owner: 'text', line: 'event', type: 'text', at: 'int' },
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
      pruneCame(ctx);
    }
    raiseCards(ctx);
    followCame(ctx);
  },
  commands: { chooseCard, hearSecret },
  // The lever sent with a card's choice (`card` in its data, its kind the plate's, within the hour
  // the choice was kept) cites the `card.chosen` line, so "why?" walks from what it changed to the
  // card (Slice 3, V-395). The hour covers a tick the worker ran between the two orders.
  cites(world, command) {
    const card = command.data['card'];
    if (typeof card !== 'number') return undefined;
    const row = tableOf(world, 'card').find((r) => r.id === card);
    const answer = row?.['answer'] as number | undefined;
    const at = answer ? findEvent(world.log, answer)?.tick : undefined;
    if (!answer || at === undefined || row!['lever'] !== command.kind) return undefined;
    return world.tick - at <= TICKS_PER_HOUR ? answer : undefined;
  },
};
