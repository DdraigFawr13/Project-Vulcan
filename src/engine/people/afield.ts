// A person out on a trip with a pack (6W Slice 5, V-206): they eat from the pack, drink where
// they are, warm themselves at a small fire of the wood about, sleep at camp, and otherwise go on
// with the trip at any hour; the troubles of the way are rolled as they walk. Back home with the
// job done, the pack is put down (land `unpack`).
import type { EntityRow } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import { farWorker } from './farwork.ts';
import { needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { lineOf, wander } from '../band/index.ts';
import {
  breakCamp,
  campWarm,
  eatPack,
  lookFor,
  makeCamp,
  packUp,
  trouble,
  unpack,
} from '../land/index.ts';
import { isDark } from '../lamp/index.ts';
import { drinking } from './drink.ts';
import { working } from './jobs.ts';

/** Setting off to a yard's kiln on a way over `mine.pack` steps: packed for `mine.days` days, as a
 * far miner is (V-247 q2). */
export function packForYard(ctx: SystemContext, p: EntityRow): void {
  const mine = ctx.content.work.mine;
  if (p['packed'] || p['job'] === mine.job || !farWorker(ctx, p)) return;
  if ((p['path'] as number[]).length > mine.pack) packUp(ctx, p, mine.days);
}

/** Whether `p` is on a trip with their pack: a scout, or a miner gone to far work (V-227,
 * V-231) unless standing still at home, where they keep the pack but live as at home. Anyone
 * else packed puts the pack down once home. */
function onTrip(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (p['job'] === content.work.scout.job) return true;
  const g = greenOf(world);
  const near = Math.max(Math.abs((p['x'] as number) - g.x), Math.abs((p['y'] as number) - g.y));
  const home = near <= content.work.scout.home && p['z'] === 0;
  const still = !(p['path'] as number[]).length;
  if (farWorker(ctx, p)) return !(home && still);
  if (home) unpack(ctx, p);
  return false;
}

/** Whether they lie down now: at night, tired, or (a miner on the surface, whose work wants
 * daylight) at dusk, by the shaft with the ladder's logs kept, not carried home. */
function campNow(ctx: SystemContext, p: EntityRow, night: boolean): boolean {
  const { world, content } = ctx;
  const rest = needOf(world, p.id, 'rest')?.['value'] as number;
  const miner = p['job'] === content.work.mine.job;
  const dusk = miner && p['z'] === 0 && isDark(content, world.tick);
  if (!night && !dusk && rest >= lineOf(ctx, p, 'rest')) return false;
  makeCamp(ctx, p, night || dusk);
  return true;
}

/** A miner out of food: on the way to eat, or under their food line with the pack empty (a
 * scout turns home instead, land `eatPack`). */
function goingToEat(ctx: SystemContext, p: EntityRow): boolean {
  if (!farWorker(ctx, p)) return false;
  if (p['doing'] === 'eat') return true;
  const food = needOf(ctx.world, p.id, 'food')?.['value'] as number | undefined;
  return food !== undefined && food < lineOf(ctx, p, 'food');
}

/** One minute's choice for someone packed for a trip; false when they are not on one (their
 * pack put down once they are home) and the ordinary round goes on. */
export function afield(ctx: SystemContext, p: EntityRow, night: boolean): boolean {
  const { world, content } = ctx;
  if (!p['packed'] || !onTrip(ctx, p)) return false;
  if (p['doing'] === 'sleep') {
    const rest = needOf(world, p.id, 'rest')?.['value'] as number;
    if (night || rest < content.life.sleep.wake) return true;
    breakCamp(ctx, p);
    p['doing'] = '';
  }
  if (eatPack(ctx, p)) return true;
  // Hungry with nothing left in the pack, a miner goes to eat as anyone does (V-231).
  if (goingToEat(ctx, p)) return false;
  if (drinking(ctx, p) || campWarm(ctx, p) || campNow(ctx, p, night)) return true;
  // The troubles of the way and a search are a scout's.
  if (!farWorker(ctx, p)) {
    trouble(ctx, p);
    lookFor(ctx, p);
  }
  if (working(ctx, p, true)) p['doing'] = 'work';
  else wander(ctx, p);
  return true;
}
