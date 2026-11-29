// The outlaws' system (6E Slice 3, V-260): each minute it looks at who was just set to leave and
// may send them to the woods instead (before they reach the road); each hour the road for the
// twice cast out, the reeve's visits, pardons at the moot and the camp found; at `raid.hour` a
// raid, at `help.hour` kin's help, and at `hour` the camp's day (food, poaching, followers, a
// foe of the lord coming home, winter's begging and the snow).
import { clockAt, TICKS_PER_HOUR } from '../core/index.ts';
import { linesAfter } from '../log/index.ts';
import type { System } from '../sim/index.ts';
import { found, lordTurned, pardons, winter } from './home.ts';
import { campDay, help, raid } from './live.ts';
import { reeveCame } from './men.ts';
import { followers, lookAtLeavers } from './stay.ts';
import { liveCamp, OUTLAW_TABLES } from './tables.ts';
import { roads } from './woods.ts';

export const outlawSystem: System = {
  id: 'outlaw',
  every: 'minute',
  stream: 'outlaw',
  emits: [
    'outlaw.camped',
    'outlaw.joined',
    'outlaw.poached',
    'outlaw.raided',
    'outlaw.helped',
    'outlaw.found',
    'outlaw.pardoned',
    'outlaw.unpardoned',
    'outlaw.home',
    'outlaw.begged',
    'outlaw.told',
    'outlaw.taken',
    'outlaw.road',
  ],
  tables: OUTLAW_TABLES,
  run(ctx) {
    const { world, content, state } = ctx;
    lookAtLeavers(ctx);
    if (world.tick % TICKS_PER_HOUR !== 0) return;
    roads(ctx);
    const fresh = linesAfter(world.log, state['seen'] ?? 0);
    if (fresh.length) state['seen'] = fresh.at(-1)!.id;
    const camp = liveCamp(world);
    pardons(ctx, camp);
    if (!camp) return;
    for (const e of fresh) if (e.type === 'lord.tithed' && !camp['ended']) reeveCame(ctx, camp, e);
    if (camp['ended']) return;
    found(ctx, camp);
    const o = content.defy.outlaw;
    const hour = clockAt(world.tick, content.calendar).hour;
    if (hour === o.raid.hour) raid(ctx, camp);
    if (hour === o.help.hour) help(ctx, camp);
    if (hour !== o.hour) return;
    campDay(ctx, camp);
    followers(ctx, camp);
    lordTurned(ctx, camp);
    if (!camp['ended']) winter(ctx, camp);
  },
};
