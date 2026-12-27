// The marks system (6E Slice 7, V-327): hourly, the awake who pass a mark recall its tale and feel
// it (pass.ts); daily, the gibbet's season and year (gibbet.ts), the stocks (stocks.ts) and a wooden grave marker's ten
// years (it falls: the grave row's `marker` goes to 0, with a line); once a year the carved stone
// (stone.ts); each season a board on the hall wall (wall.ts, told.ts, P8 Slice 11). Reads graves, ruins and stories as data; writes its tables, memories and tale rows
// through tales `recall`.
import { entityOf } from '../entity/index.ts';
import { clockAt, TICKS_PER_DAY } from '../core/index.ts';
import { onGround } from '../build/index.ts';
import { recordOf } from '../log/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { gibbetDay } from './gibbet.ts';
import { findsRobbed, forgetFelt, passHour } from './pass.ts';
import { carveStone, carvingHour } from './stone.ts';
import { stocksDay } from './stocks.ts';
import { raiseMarks } from './testmarks.ts';
import { showMagic } from './testmagic.ts';
import { MARKS_TABLES } from './tables.ts';
import { burnBoards, moveBoards, readBoards, tellBoards } from './told.ts';
import { beginBoard, beginningHour, carveBoard } from './wall.ts';

/** A wooden marker stands `kinds.grave.lasts` days after the burial, then falls. */
function markersDay(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const lasts = content.tales.marks.kinds['grave']?.lasts ?? 0;
  if (!lasts) return;
  for (const g of onGround(world)) {
    if (g['marker'] !== 1 || g['state'] !== 'filled') continue;
    // The burial's tick; if its record has gone, the day the marks system first saw the marker.
    const at =
      recordOf(world, g['buried'] as number)?.tick ?? (state[`marker#${g.id}`] ??= world.tick);
    if (world.tick - at < lasts * TICKS_PER_DAY) continue;
    g['marker'] = 0;
    delete state[`marker#${g.id}`];
    const name = entityOf(world, 'person', g['person'] as number)?.['name'];
    ctx.emit('mark.markerFell', {
      causes: [g['buried'] as number],
      actors: [g['person'] as number],
      data: { name: String(name ?? 'someone') },
    });
  }
}

export const marksSystem: System = {
  id: 'marks',
  every: 'hour',
  emits: [
    'mark.passed',
    'mark.cutDown',
    'mark.gibbetDown',
    'mark.markerFell',
    'mark.carved',
    'mark.wallCarved',
    'mark.wallRead',
    'mark.wallTold',
    'mark.wallMoved',
    'mark.wallBurned',
    'mark.foundRobbed',
    'mark.stocks',
    'mark.stocksDown',
  ],
  tables: MARKS_TABLES,
  commands: {
    raiseMarks: (ctx, command, cause) => raiseMarks(ctx, command.data, cause),
    showMagic: (ctx, command, cause) => showMagic(ctx, command.data, cause),
  },
  run(ctx) {
    passHour(ctx);
    findsRobbed(ctx);
    if (clockAt(ctx.world.tick, ctx.content.calendar).hour === 0) {
      gibbetDay(ctx);
      stocksDay(ctx);
      markersDay(ctx);
      forgetFelt(ctx);
    }
    if (carvingHour(ctx)) carveStone(ctx);
    burnBoards(ctx);
    moveBoards(ctx);
    if (beginningHour(ctx)) beginBoard(ctx);
    carveBoard(ctx);
    readBoards(ctx);
    tellBoards(ctx);
  },
};
