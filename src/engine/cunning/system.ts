// The cunning crafts system (P7 Slice 6, V-343), hourly, stream `cunning`: the bedtime round of
// sleeping draughts (sleep.ts) and the costs of enchanted tools (cost.ts). The still's work and
// enchanting run in the people's minute (still.ts, enchant.ts, through the gift row); a fever
// draught is given by the healer (care `draught.ts`). Owns the `charm` table.
import type { System } from '../sim/index.ts';
import { charmCosts } from './cost.ts';
import { CHARM_TABLES } from './enchant.ts';
import { sleepHour } from './sleep.ts';

export const cunningSystem: System = {
  id: 'cunning',
  every: 'hour',
  stream: 'cunning',
  tables: CHARM_TABLES,
  emits: [
    'still.brewed',
    'still.given',
    'still.slept',
    'enchant.dug',
    'enchant.made',
    'enchant.cost',
  ],
  run(ctx) {
    sleepHour(ctx);
    charmCosts(ctx);
  },
};
