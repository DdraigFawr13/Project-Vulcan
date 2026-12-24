// The lives system (Phase 8P Slice 6, V-420): everyone's life in short, kept from the day they come
// whoever the player follows, so following stays a setting of the page. It runs last, so it reads
// each minute's lines the minute they are written; no dice, no ledger line.
import { TICKS_PER_DAY } from '../core/index.ts';
import { linesAfter } from '../log/index.ts';
import type { System } from '../sim/index.ts';
import { keep, mark, sweep } from './keep.ts';
import { LIVES_TABLES } from './tables.ts';

export const livesSystem: System = {
  id: 'lives',
  every: 'minute',
  initialState: { seen: 0 },
  tables: LIVES_TABLES,
  run(ctx) {
    const { world, state } = ctx;
    if (!state['seen']) sweep(ctx);
    for (const e of linesAfter(world.log, state['seen'] ?? 0)) {
      keep(ctx, e);
      mark(world, e);
      state['seen'] = e.id;
    }
    if (world.tick % TICKS_PER_DAY === 0) sweep(ctx);
  },
};
