// The town systems (6D, V-244, V-245): `town` owns the town's stage and its street names; each
// day it looks at the next stage's needs (stages.ts), from the High Street's stage plans the High
// Street once, and names streets with homes on them (streets.ts). `townname` (6D Slice 7) owns the
// town's own name: each hour from the naming stage, the first moot held names the town (name.ts),
// so the name is chosen the evening of the moot.
import type { System } from '../sim/index.ts';
import { NAME_TABLES, nameTown } from './name.ts';
import { checkHighStreet, checkStage } from './stages.ts';
import { nameStreets, STREET_TABLES } from './streets.ts';

export const townSystem: System = {
  id: 'town',
  every: 'day',
  emits: ['town.stage', 'town.highStreet', 'town.streetNamed'],
  tables: STREET_TABLES,
  // Each stage's line stays cited, so the town page can date it after its day is sealed.
  refs: ['line', 'high', 'r1', 'r2', 'r3', 'r4', 'r5'],
  run(ctx) {
    checkStage(ctx);
    checkHighStreet(ctx);
    nameStreets(ctx);
  },
};

export const townNameSystem: System = {
  id: 'townname',
  every: 'hour',
  emits: ['town.named'],
  tables: NAME_TABLES,
  refs: ['named'],
  run(ctx) {
    // The town system's stage and when the naming stage was reached, read as data.
    const town = ctx.world.systems['town'] ?? {};
    nameTown(ctx, town['stage'] ?? 0, town['since'] ?? 0);
  },
};
