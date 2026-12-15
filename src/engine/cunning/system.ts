// The cunning crafts system (P7 Slice 6, V-343), hourly, stream `cunning`: the bedtime round of
// sleeping draughts (sleep.ts). The still's work runs in the people's minute (still.ts, through
// the gift row); a fever draught is given by the healer (care `draught.ts`).
import type { System } from '../sim/index.ts';
import { sleepHour } from './sleep.ts';

export const cunningSystem: System = {
  id: 'cunning',
  every: 'hour',
  stream: 'cunning',
  emits: ['still.brewed', 'still.given', 'still.slept'],
  run(ctx) {
    sleepHour(ctx);
  },
};
