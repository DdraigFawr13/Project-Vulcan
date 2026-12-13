// The colony system (P6.6, V-146, V-158, V-159): owns the colony's standing and its causes, the
// elder and the factions. Each hour it sees whether a law moved under a faction or the elder is
// gone; at colony.json `hour` each day it drops spent causes, tallies the winter, adds the weekly
// causes, lets factions form, change and break up (troubles too, 6U Slice 6), and on its day calls and holds the moot and the
// elder's chair (6D, `moot.ts`, `chair.ts`), where the elder is voted.
// The `letStand` lever turns down a petition; changing the law is the other answer.
import { clockAt, TICKS_PER_DAY } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { callChair, holdChair } from './chair.ts';
import { elderGone, pickElder } from './elder.ts';
import { callMoot, holdMoot, mootToday } from './moot.ts';
import { factionsDay, lawsMoved, letStand } from './faction.ts';
import { expire, weekly, winterTally } from './standing.ts';
import { COLONY_TABLES } from './tables.ts';
import { troublesDay } from './trouble.ts';

function begin(ctx: SystemContext): void {
  addEntity(ctx.world, 'standing', {
    ...{ standing: ctx.content.colony.standing.start, elder: 0, line: 0, friends: [] },
    ...{ took: ctx.content.colony.standing.start, why: '' },
  });
}

/** The moot and the elder's chair (6D Slice 3): called at `moot.hour`, held after their hours. */
function mootHour(ctx: SystemContext, hour: number): void {
  const { world, content } = ctx;
  const m = content.colony.moot;
  if (mootToday(world, content, 'moot')) {
    if (hour === m.hour) callMoot(ctx);
    else if (hour >= m.hour + m.hours && hour <= m.hour + m.hours + m.wait) holdMoot(ctx, hour);
  }
  if (mootToday(world, content, 'chair')) {
    if (hour === m.hour) callChair(ctx);
    else if (hour >= m.hour + m.chair.hours && hour <= m.hour + m.chair.hours + m.wait)
      holdChair(ctx, hour);
  }
}

export const colonySystem: System = {
  id: 'colony',
  every: 'hour',
  emits: [
    'colony.standing',
    'colony.elder',
    'colony.faction',
    'colony.petition',
    'colony.joined',
    'colony.disbanded',
    'colony.trouble',
    'colony.moot',
    'colony.mootProtest',
    'colony.mootQuiet',
    'colony.mootStayed',
    'colony.mootAway',
    'colony.mootPetition',
    'colony.mootTalk',
    'colony.slackWork',
    'colony.chair',
    'colony.chairEmpty',
  ],
  tables: COLONY_TABLES,
  init: begin,
  commands: {
    letStand: (ctx, command, cause) =>
      letStand(ctx, Number((command.data as { faction?: unknown }).faction), cause),
  },
  run(ctx) {
    const { world, content } = ctx;
    // A world saved before P6.6 gets its row on first use.
    if (!world.entities['standing']?.length) begin(ctx);
    lawsMoved(ctx);
    elderGone(ctx);
    const hour = clockAt(world.tick, content.calendar).hour;
    mootHour(ctx, hour);
    if (hour !== content.colony.hour) return;
    const day = Math.floor(world.tick / TICKS_PER_DAY);
    expire(ctx);
    winterTally(ctx);
    if (day > 0) weekly(ctx, day);
    // The founding band's first choosing; after that the elder is voted at the moot (6D).
    if (day === 0) pickElder(ctx);
    factionsDay(ctx);
    troublesDay(ctx);
  },
};
