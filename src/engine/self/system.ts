// The self system (P6.4, V-146, V-156; 6U Slice 5, V-282): each hour it settles the ambitions the
// new ledger lines settle (lines.ts); once a day, at self.json `hour`, everyone alive works out
// their roles (roles.ts), notes the turns of life they have passed (life.ts) and looks at their
// ambition (ambitions.ts): reached, a step closer or given up, and, with none, one taken at a turn
// of life, or every `ambition.checkDays` days by chance; hard years, the lord's demands and rivals
// end some in life (blows.ts). Laws read both (law `weigh.ts`); people
// practise for an ambition in free time (`mind.ts`). Owns `role` and `ambition`; its state holds
// the last line read (`seen`), the turns passed (`life#<id>`), deaths awaiting a burial line
// (`died#<ambition>`) and the elder's-seat losses counted (`loss#<ambition>`).
import { clockAt, TICKS_PER_DAY } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { linesAfter } from '../log/index.ts';
import type { System } from '../sim/index.ts';
import { takeUp, tend } from './ambitions.ts';
import { settleBlows } from './blows.ts';
import { passTurns } from './life.ts';
import { settleLines, sweep } from './lines.ts';
import { settleRoles } from './roles.ts';
import { SELF_TABLES } from './tables.ts';

export const selfSystem: System = {
  id: 'self',
  every: 'hour',
  stream: 'beliefs',
  emits: [
    ...['self.role', 'self.ambition', 'self.fulfilled'],
    ...['self.gaveUp', 'self.lost', 'self.diedWanting'],
  ],
  tables: SELF_TABLES,
  init(ctx) {
    for (const p of alive(ctx.world)) {
      settleRoles(ctx, p, true);
      passTurns(ctx.state, ctx.world, ctx.content, p, true);
    }
    ctx.state['seen'] = ctx.world.log.at(-1)?.id ?? 0;
  },
  run(ctx) {
    const { world, content, state } = ctx;
    const fresh = linesAfter(world.log, state['seen'] ?? 0);
    if (fresh.length) {
      state['seen'] = fresh.at(-1)!.id;
      settleLines(ctx, fresh);
      settleBlows(ctx, fresh);
    }
    if (clockAt(world.tick, content.calendar).hour !== content.self.hour) return;
    const day = Math.floor(world.tick / TICKS_PER_DAY);
    const check = day % content.self.ambition.checkDays === 0;
    sweep(ctx);
    for (const p of alive(ctx.world)) {
      settleRoles(ctx, p, false);
      const turn = passTurns(state, world, content, p, false);
      tend(ctx, p);
      takeUp(ctx, p, turn, check);
    }
  },
};
