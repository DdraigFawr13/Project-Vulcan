// Dragons (P8 Slice 9, V-439, docs/DRAGONS.md): a dragon of the world's record whose range reaches
// the valley comes on booked days, by day, and wants what its temper says. The valley pays it, sets
// a price on its head or says nothing; nobody is ordered to carry, pay or fight. A valley with none
// in range has no row here and never sees one.
import type { EntityRow } from '../core/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { agePass, passBy, settleNear, visitDue } from './book.ts';
import { bountyHour, setPrice, takeInHunter } from './bounty.ts';
import { meet } from './meet.ts';
import { DRAGON_TABLES, dragonOf } from './tables.ts';
import { showDragon } from './testdragon.ts';
import { act, fly, flyIn, gone, land, layPrice } from './visit.ts';

/** A minute of a visit under way: in the air, down by the green, or on its way home. */
function visitMinute(ctx: SystemContext, d: EntityRow): void {
  const { tick } = ctx.world;
  const m = ctx.content.dragon;
  if (d['state'] === 'sky') {
    if (fly(ctx, d, d['gx'] as number, d['gy'] as number)) land(ctx, d);
  } else if (d['state'] === 'in') {
    if (!d['ask'] && tick - (d['at'] as number) >= m.meet) meet(ctx, d);
    else if (d['ask'] && tick >= (d['act'] as number)) act(ctx, d);
  } else if (d['state'] === 'off') {
    if (fly(ctx, d, d['hx'] as number, d['hy'] as number)) gone(d);
  }
}

export const dragonSystem: System = {
  id: 'dragon',
  every: 'minute',
  stream: 'dragon',
  tables: DRAGON_TABLES,
  emits: [
    ...['dragon.record', 'dragon.near', 'dragon.passed', 'dragon.woke', 'dragon.slept'],
    ...['dragon.died', 'dragon.came', 'dragon.paid', 'dragon.spurned', 'dragon.unwilling'],
    ...['dragon.took', 'dragon.priced', 'dragon.hunter', 'dragon.priceBack'],
    ...['dragon.hunterHome', 'dragon.fought', 'dragon.stays', 'dragon.hurt', 'dragon.killed'],
  ],
  commands: {
    layPrice: (ctx, _command, cause) => layPrice(ctx, dragonOf(ctx.world), cause),
    setPrice: (ctx, _command, cause) => setPrice(ctx, cause),
    // Test mode only: a dragon down by the green at once, for the screens' check.
    showDragon: (ctx, command, cause) => showDragon(ctx, command.data, cause),
  },
  init: settleNear,
  run(ctx) {
    const d = dragonOf(ctx.world);
    if (!d) return;
    const { tick } = ctx.world;
    takeInHunter(ctx);
    if (tick % 60 === 0) {
      bountyHour(ctx);
      if (d['state'] === 'away' || d['state'] === 'asleep') agePass(ctx, d);
      if (d['state'] === 'away') passBy(ctx, d);
      if (visitDue(ctx, d)) flyIn(ctx, d);
    }
    visitMinute(ctx, d);
  },
};
