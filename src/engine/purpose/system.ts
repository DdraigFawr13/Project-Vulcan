// The purpose system (Phase 8P Slice 5, V-417, V-418; docs/VALLEY_PURPOSE.md): the founding promise
// and the season's aims. Each minute it follows the promise's lines (nothing to do while none is
// made); each midnight it hands the promise on, ends the aim taken, judges the year and offers the
// season's aims. Commands: `makePromise`, `passPromise`, `backAim`, `dropAim`. It draws no dice, and a valley where
// none of them is given runs as it always did.
import { clockAt, TICKS_PER_DAY } from '../core/index.ts';
import type { System } from '../sim/index.ts';
import { aimDay, backAim, dropAim, OFFER_REFS, setOffers } from './aims.ts';
import { judgeYear } from './judge.ts';
import { LEVER_LINES } from './levers.ts';
import { followPromise, handOn, makePromise, passPromise } from './promise.ts';
import { PURPOSE_TABLES } from './tables.ts';

export const purposeSystem: System = {
  id: 'purpose',
  every: 'minute',
  emits: [
    ...['promise.made', 'promise.broken', 'promise.kept', 'promise.unkept'],
    ...['promise.carried', 'promise.alone', 'colony.standing'],
    ...['aim.backed', 'aim.met', 'aim.missed', 'aim.dropped', ...LEVER_LINES],
  ],
  // `turned` the tick of the last season's turn; the offers (aims.ts) keep theirs beside it.
  initialState: { seen: 0, turned: 0, season: 0 },
  refs: OFFER_REFS,
  tables: PURPOSE_TABLES,
  commands: { makePromise, passPromise, backAim, dropAim },
  run(ctx) {
    const { world, content } = ctx;
    followPromise(ctx);
    // An aim ends with the day, so the season's recap, written at midnight, tells it.
    if ((world.tick + 1) % TICKS_PER_DAY === 0) aimDay(ctx);
    if (world.tick % TICKS_PER_DAY) return;
    handOn(ctx);
    const now = clockAt(world.tick, content.calendar);
    const before = clockAt(world.tick - TICKS_PER_DAY, content.calendar);
    if (now.season === before.season) return;
    if (now.year !== before.year) judgeYear(ctx);
    setOffers(ctx);
  },
};
