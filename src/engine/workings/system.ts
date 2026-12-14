// The workings system (6F Slice 6, V-295): once a day, props rot and are renewed, unpropped
// tunnel tiles may fall in, and mines flood and drain. Digging notes its tiles (`noteDug`, called
// by land's miners).
import type { System } from '../sim/index.ts';
import { caveIns } from './fall.ts';
import { floodDay } from './flood.ts';
import { knockShrines } from './knock.ts';
import { clearDark } from './air.ts';
import { rotProps } from './props.ts';
import { WORKINGS_TABLES } from './tables.ts';

export const workingsSystem: System = {
  id: 'workings',
  every: 'day',
  stream: 'threats',
  emits: [
    ...['mine.propped', 'mine.unpropped', 'mine.propsRotted', 'mine.propsRenewed'],
    ...['mine.fellIn', 'mine.dugThrough', 'mine.flooded', 'mine.floodedGround'],
    ...['mine.floodDrained', 'mine.shrinePlanned'],
  ],
  tables: WORKINGS_TABLES,
  run(ctx) {
    rotProps(ctx);
    caveIns(ctx);
    floodDay(ctx);
    knockShrines(ctx);
    clearDark(ctx.world);
  },
};
