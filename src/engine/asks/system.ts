// The asks system (6C Slice 3, V-225): owns the asks' levers and the villages' regard; each day a
// village may ask (calls.ts); each hour a village's ask whose day has come is fetched
// (villages.ts), a second visit due is made (visits.ts), the shrine asks at a harvest home (shrine.ts), and a carrier who
// gave up the way to the barn is let go; a wandering master may come (masters.ts). The lord's asks are engine lord's; the goods table is
// goods' (asks.ts).
import { TICKS_PER_HOUR } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { liveAsks } from '../goods/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { passAsk, takeAsk } from './levers.ts';
import { dreamsHour } from './dreams.ts';
import { guestsAsk, guestsMinute } from './guests.ts';
import { mastersAsk, mastersCome } from './masters.ts';
import { harvestAfter, shrineAsks } from './shrine.ts';
import { witchesCome } from './witch.ts';
import { villagesCall } from './calls.ts';
import { REGARD_TABLES, villagesDue } from './villages.ts';
import { visitsDue } from './visits.ts';

/** A carrier no longer hauling for the ask is no longer on the way. */
function letGo(ctx: SystemContext): void {
  for (const a of liveAsks(ctx.world)) {
    const going = (a['going'] as number[])[0];
    if (!going) continue;
    const p = alive(ctx.world).find((q) => q.id === going);
    if (!p || p['job'] !== 'haul' || p['ask'] !== a.id) a['going'] = [];
  }
}

export const asksSystem: System = {
  id: 'asks',
  every: 'minute',
  emits: [
    ...[
      'ask.taken',
      'ask.letPass',
      'neighbour.asked',
      'region.record',
      'ask.gift',
      'ask.regard',
      'faith.asked',
    ],
    ...['ask.done', 'ask.late', 'ask.passed', 'ask.unanswered', 'ask.bookTaken'],
    ...['neighbour.helped', 'neighbour.cold', 'neighbour.setOut'],
    ...['guest.asked', 'guest.stays', 'guest.tale', 'dream.asked'],
    ...['master.came', 'master.asked', 'master.book', 'master.taught'],
    ...['witch.came', 'witch.asked', 'witch.taught'],
  ],
  stream: 'asks',
  tables: REGARD_TABLES,
  // `home` the last harvest-home supper row
  // the shrine asked at; `guest` the season of the last guest's ask (year × 4 + season); `master`
  // the year the last wandering master came (masters.ts); `witch` the year the last hedge-witch came
  // (witch.ts).
  initialState: { home: 0, guest: -1, master: 0, witch: 0 },
  commands: {
    takeAsk: (ctx, command, cause) => takeAsk(ctx, command.data, cause),
    passAsk: (ctx, command, cause) => passAsk(ctx, command.data, cause),
  },
  run(ctx) {
    const { state } = ctx;
    state['guest'] = guestsAsk(ctx, state['guest'] ?? -1);
    mastersAsk(ctx);
    guestsMinute(ctx);
    if (ctx.world.tick % TICKS_PER_HOUR) return;
    state['master'] = mastersCome(ctx, state['master'] ?? 0);
    state['witch'] = witchesCome(ctx, state['witch'] ?? 0);
    letGo(ctx);
    villagesDue(ctx);
    visitsDue(ctx);
    villagesCall(ctx);
    dreamsHour(ctx);
    const home = harvestAfter(ctx, state['home'] ?? 0);
    if (!home) return;
    state['home'] = home.id;
    shrineAsks(ctx, home['line'] as number);
  },
};
