// The cunning crafts system (P7 Slice 6, V-343), hourly, stream `cunning`: the bedtime round of
// sleeping draughts (sleep.ts), the costs of enchanted tools (cost.ts) and the asks for wards
// (ward.ts). The still's work and
// enchanting run in the people's minute (still.ts, enchant.ts, through the gift row); a fever
// draught is given by the healer (care `draught.ts`). Owns the `charm` and `ward` tables.
import type { System } from '../sim/index.ts';
import { charmCosts } from './cost.ts';
import { CHARM_TABLES } from './enchant.ts';
import { sleepHour } from './sleep.ts';
import { WARD_TABLES, wardHour } from './ward.ts';

export const cunningSystem: System = {
  id: 'cunning',
  every: 'hour',
  stream: 'cunning',
  tables: { ...CHARM_TABLES, ...WARD_TABLES },
  emits: [
    'still.brewed',
    'still.given',
    'still.slept',
    'enchant.dug',
    'enchant.made',
    'enchant.cost',
    'ward.asked',
    'ward.carved',
  ],
  run(ctx) {
    sleepHour(ctx);
    charmCosts(ctx);
    wardHour(ctx);
  },
};
