// The blaze system (P8 Slice 6, V-383, docs/FIRE_AND_FAMINE.md): fires that spread. Hourly it
// takes the storyteller's fire day at a real spark and looks for lightning; every minute of a fire
// it hears the cry and the bell, throws the water line's buckets, burns what is out of time and
// spreads to what stands within reach, and tells it when all is out. People answer it in their own round
// (`fireRung`).
import { TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { personOf, tableOf } from '../entity/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { forget, mend, putOut } from './after.ts';
import { burn, fetchOut, roofFalls } from './rescue.ts';
import { lightning, takeFireDay } from './spark.ts';
import { burnDown, douse, spread } from './spread.ts';
import { BLAZE_TABLES, blazeNow, burningNow } from './tables.ts';
import { showFire } from './testfire.ts';
import { called } from './things.ts';
import { answerFire, fireBell, flowNow, fromFire, hearBell, standDown } from './water.ts';

/** Those carrying water close to the fire may be scorched. */
function scorch(ctx: SystemContext, blaze: EntityRow): void {
  const { line, burns, words } = ctx.content.blaze;
  for (const b of tableOf(ctx.world, 'bucket')) {
    const p = b['role'] === 'line' && personOf(ctx.world, b['person'] as number);
    if (!p || p['doing'] !== 'bucket' || fromFire(ctx, p) > line.beside) continue;
    if (ctx.rng().chance(burns.line))
      burn(ctx, p, burns.light, words['atLine']!, blaze['line'] as number);
  }
}

/** One minute of a fire. */
function burnMinute(ctx: SystemContext, blaze: EntityRow): void {
  hearBell(ctx, blaze);
  answerFire(ctx, blaze);
  fetchOut(ctx);
  const flow = flowNow(ctx, blaze);
  douse(ctx, blaze, flow);
  for (const t of burnDown(ctx)) roofFalls(ctx, t);
  const fresh = spread(ctx, blaze, flow)[0];
  const row = fresh && tableOf(ctx.world, 'burning').find((t) => t.id === fresh);
  if (row) {
    const what = called(ctx.world, ctx.content, row);
    const why = ctx.content.blaze.words['bell']!.replace('{what}', what);
    fireBell(ctx, blaze, why, row['line'] as number);
  }
  if (burningNow(ctx.world).length) return scorch(ctx, blaze);
  putOut(ctx, blaze);
  forget(ctx);
  standDown(ctx);
}

export const blazeSystem: System = {
  id: 'blaze',
  every: 'minute',
  stream: 'blaze',
  tables: BLAZE_TABLES,
  emits: [
    ...['blaze.began', 'blaze.spread', 'blaze.cry', 'blaze.bell', 'blaze.rescued', 'blaze.out'],
  ],
  // The last lightning line looked at.
  initialState: { boltSeen: 0 },
  // Test mode only: a fire begun at once for the screens' check.
  commands: { showFire: (ctx, _command, cause) => showFire(ctx, cause) },
  run(ctx) {
    if (ctx.world.tick % TICKS_PER_HOUR === 0) {
      mend(ctx);
      lightning(ctx);
      takeFireDay(ctx);
    }
    const blaze = blazeNow(ctx.world);
    if (blaze) burnMinute(ctx, blaze);
  },
};
