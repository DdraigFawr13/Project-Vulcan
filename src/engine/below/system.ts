// What comes up from below (P8 Slice 7, V-434, docs/BELOW.md): hourly it notes caves opened and
// what lives in them, takes the storyteller's breach, and keeps the miners' walls planned; every
// ten minutes someone below may find a sign; every minute while beasts are out they walk, fight,
// feed and go back.
import { TICKS_PER_HOUR } from '../core/index.ts';
import type { System } from '../sim/index.ts';
import { comeUp, findSign, outMinute, takeBreach } from './breach.ts';
import { floodedCaves, noteCaves } from './dens.ts';
import { BELOW_TABLES, breachNow } from './tables.ts';
import { showBreach } from './testbelow.ts';
import { planWalls, setCaves } from './walls.ts';

const SIGN_EVERY = 10;

export const belowSystem: System = {
  id: 'below',
  every: 'minute',
  stream: 'below',
  tables: BELOW_TABLES,
  emits: [
    ...['below.bones', 'below.sign', 'below.up', 'below.fought', 'below.fed', 'below.killed'],
    ...['below.gone', 'below.order', 'below.wallLaid', 'below.walled', 'below.wallShort'],
    ...['below.wallTaken', 'below.opened', 'below.left', 'below.woke'],
  ],
  // The Caves order (`wall` 1: Wall up) and its line, the last line read, the order under which
  // stone was said to be short, the last cave's walled line, and 1 once the old dark is woken.
  initialState: { wall: 0, order: 0, seen: 0, short: 0, shut: 0, woke: 0 },
  refs: ['order', 'shut'],
  commands: {
    setCaves: (ctx, command, cause) => setCaves(ctx, command.data, cause),
    // Test mode only: a breach begun at once for the screens' check.
    showBreach: (ctx, command, cause) => showBreach(ctx, command.data, cause),
  },
  run(ctx) {
    const { world } = ctx;
    if (world.tick % TICKS_PER_HOUR === 0) {
      noteCaves(ctx);
      floodedCaves(ctx);
      takeBreach(ctx);
      planWalls(ctx);
    }
    const b = breachNow(world);
    if (!b) return;
    if (b['state'] === 'below') {
      if (world.tick % SIGN_EVERY === 0) findSign(ctx, b);
      comeUp(ctx, b);
    } else outMinute(ctx, b);
  },
};
