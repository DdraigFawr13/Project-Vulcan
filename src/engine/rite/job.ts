// The rite job (people `jobtable.ts`, taken up in `jobs.ts` before the schoolroom's lessons): a
// call due first, else the day at the circle; a minute of whichever it went to.
import type { EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { callMinute, takeUpCall } from './call.ts';
import { CALL } from './common.ts';
import { takeUpTrip, tripMinute } from './trip.ts';

/** A call due, else the pair's day at the circle; true when taken up. */
export const takeUpRite = (ctx: SystemContext, p: EntityRow): boolean =>
  takeUpCall(ctx, p) || takeUpTrip(ctx, p);

/** A minute of the rite in hand. */
export const riteMinute = (ctx: SystemContext, p: EntityRow): boolean =>
  p['what'] === CALL ? callMinute(ctx, p) : tripMinute(ctx, p);
