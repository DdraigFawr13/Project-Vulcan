// The town system (6D, V-244, V-245): owns the town's stage. Daily it looks at the next stage's
// needs (stages.ts) and, from the High Street's stage, plans the High Street once.
import type { System } from '../sim/index.ts';
import { checkHighStreet, checkStage } from './stages.ts';

export const townSystem: System = {
  id: 'town',
  every: 'day',
  emits: ['town.stage', 'town.highStreet'],
  run(ctx) {
    checkStage(ctx);
    checkHighStreet(ctx);
  },
};
