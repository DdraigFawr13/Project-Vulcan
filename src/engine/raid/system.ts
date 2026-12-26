// The raid system (P8 Slice 5, V-381, docs/RAIDS.md): takes the storyteller's raid threats and
// plays each raid out, every minute while one is under way: hungry folk by night, warlike folk
// camped with their ask answered under the Tribute law, coming in, the fight, what they take,
// those left down tended and sent home, and the plea to the lord over his own people.
import { TICKS_PER_HOUR } from '../core/index.ts';
import { linesAfter } from '../log/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { comeByNight, findLoss, sendHome, settle, storm } from './come.ts';
import { plead } from './plea.ts';
import { campMinute } from './siege.ts';
import { stepOff, walkOff } from './walk.ts';
import { takeThreats } from './take.ts';
import { RAID_TABLES, raidsOf } from './tables.ts';
import { showRaid } from './testraid.ts';

/** One raid's step this minute, by its state. */
function step(ctx: SystemContext, raid: ReturnType<typeof raidsOf>[number]): void {
  const { world, content } = ctx;
  const state = raid['state'];
  if (state === 'coming') comeByNight(ctx, raid);
  else if (state === 'in') settle(ctx, raid);
  else if (state === 'camp') {
    campMinute(ctx, raid);
    if (raid['answer'] === 'refuse') storm(ctx, raid);
  } else if (state === 'paid') {
    const leave = content.raids.siege.leave * TICKS_PER_HOUR;
    if (world.tick - (world.log.find((e) => e.id === raid['paid'])?.tick ?? world.tick) < leave)
      return;
    walkOff(ctx, raid);
    raid['state'] = 'gone';
    ctx.emit('raid.left', {
      causes: [raid['paid'] as number],
      data: { neighbour: raid['neighbour'] as string, why: content.raids.words['left.paid']! },
    });
  } else if (raid['ended'] === 'unseen') findLoss(ctx, raid);
}

/** Hourly: a `lord.counted` line since the last look brings the plea (q4). */
function readCounts(ctx: SystemContext): void {
  const fresh = linesAfter(ctx.world.log, ctx.state['seen'] ?? 0);
  if (fresh.length) ctx.state['seen'] = fresh.at(-1)!.id;
  const counted = fresh.find((e) => e.type === 'lord.counted');
  if (counted) plead(ctx, counted.id);
}

export const raidSystem: System = {
  id: 'raid',
  every: 'minute',
  stream: 'raid',
  tables: RAID_TABLES,
  emits: [
    ...['raid.camped', 'raid.asked', 'raid.answered', 'raid.paid', 'raid.offered', 'raid.left'],
    ...['raid.came', 'raid.stormed', 'raid.took', 'raid.found', 'raid.tended', 'raid.home'],
    ...['raid.buried', 'raid.pleaded', 'raid.fought', 'raid.drove'],
  ],
  initialState: { seen: 0 },
  // Test mode only: a raid begun at once for the screens' check.
  commands: { showRaid: (ctx, _command, cause) => showRaid(ctx, cause) },
  run(ctx) {
    const { world } = ctx;
    if (world.tick % TICKS_PER_HOUR === 0) {
      takeThreats(ctx);
      readCounts(ctx);
      sendHome(ctx);
    }
    stepOff(ctx);
    for (const raid of raidsOf(world))
      if (raid['state'] !== 'gone' || raid['ended'] === 'unseen') step(ctx, raid);
  },
};
