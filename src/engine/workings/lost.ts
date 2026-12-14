// The lost below (V-193, V-272 q8): someone whose light went out (air.ts) holds still in the dark.
// Once they have been gone `missed` minutes, a free miner who can get to them goes down to look
// (`mine.searching`), one try a half hour; anyone who comes within `sight` tiles of them on their
// level finds them (`mine.found`), and both go back to their day. A searcher who falls, dies or
// is out `missed` minutes more gives it up for another to try. Left alone `days` days, the lost
// feel their own way out (`mine.foundWay`); carried up, they are lost no more. Called each minute
// from the mind, after danger and before all else.
import { pronouns, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import { isDown, stopFor } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { able, people, spotOf, walkTo } from '../band/index.ts';
import { cheb, lostOf } from './tables.ts';

/** A searcher is looked for once in this many minutes (each try plans a walk). */
const TRY = 30;

/** One minute of `p` for the lost below: true when it took the minute. */
export function lostMinute(ctx: SystemContext, p: EntityRow): boolean {
  const rows = lostOf(ctx.world);
  if (!rows.length) return false;
  const own = rows.find((r) => r['person'] === p.id);
  if (own) return holdStill(ctx, p, own);
  const seeking = rows.find((r) => r['by'] === p.id);
  if (seeking) return seek(ctx, p, seeking);
  return rows.some((r) => takeUp(ctx, p, r));
}

/** Whether `q` stands awake and on their feet, alive. */
const upright = (ctx: SystemContext, q: EntityRow): boolean =>
  q['status'] === 'alive' && q['doing'] !== 'sleep' && !isDown(ctx.world, q.id);

/** Whether `q` stands within `sight` of the lost `p` on their level, awake and on their feet. */
function near(ctx: SystemContext, p: EntityRow, q: EntityRow): boolean {
  return (
    q.id !== p.id &&
    q['z'] === p['z'] &&
    upright(ctx, q) &&
    cheb(spotOf(p), spotOf(q)) <= ctx.content.seasons.under.lost.sight
  );
}

/** The row's searcher gives it up: back to their day, and another may try. */
function release(ctx: SystemContext, row: EntityRow): void {
  const by = personOf(ctx.world, row['by'] as number);
  if (by && by['doing'] === 'search') Object.assign(by, { doing: '', path: [] });
  row['by'] = 0;
}

/** The lost wait where they stand until someone comes near, or until they find their own way. */
function holdStill(ctx: SystemContext, p: EntityRow, row: EntityRow): boolean {
  const { world, content } = ctx;
  const by = personOf(world, row['by'] as number);
  if (by && !upright(ctx, by)) release(ctx, row);
  // Carried up while hurt, they are out of the dark.
  if ((p['z'] as number) < 1) return close(ctx, p, row, 'out');
  const finder = people(world).find((q) => near(ctx, p, q));
  if (finder) return found(ctx, finder, p, row);
  if (world.tick - (row['since'] as number) >= content.seasons.under.lost.days * TICKS_PER_DAY) {
    ctx.emit('mine.foundWay', {
      causes: [row['line'] as number],
      actors: [p.id],
      data: {
        ...{ name: p['name'] as string, their: pronouns(p).their, level: p['z'] as number },
        days: content.seasons.under.lost.days,
      },
    });
    return close(ctx, p, row, 'out');
  }
  Object.assign(p, { path: [], stride: 0, doing: 'lost' });
  return true;
}

/** The row ends (`state`): its searcher and the lost one go back to their day. */
function close(ctx: SystemContext, p: EntityRow, row: EntityRow, state: string): false {
  release(ctx, row);
  row['state'] = state;
  stopFor(ctx, p, false);
  if (p['doing'] === 'lost') p['doing'] = '';
  return false;
}

/** `q` found the lost `p`: one line, a memory, and both go back to their day. */
function found(ctx: SystemContext, q: EntityRow, p: EntityRow, row: EntityRow): false {
  const hours = Math.floor((ctx.world.tick - (row['since'] as number)) / 60);
  const line = ctx.emit('mine.found', {
    causes: [row['line'] as number],
    actors: [q.id, p.id],
    data: {
      ...{ name: q['name'] as string, lost: p['name'] as string, level: p['z'] as number },
      ...{ hours, them: pronouns(p).them },
    },
  });
  addMemory(ctx, q.id, 'found-below', line, p.id);
  if (q['doing'] === 'search') Object.assign(q, { doing: '', path: [] });
  return close(ctx, p, row, 'found');
}

/** The searcher makes for the lost; with no way there now, or out too long, they give it up. */
function seek(ctx: SystemContext, p: EntityRow, row: EntityRow): boolean {
  const lost = personOf(ctx.world, row['person'] as number);
  if (!lost || lost['status'] !== 'alive') return gone(ctx, row);
  if (near(ctx, lost, p)) return found(ctx, p, lost, row);
  const out = ctx.world.tick - (row['tried'] as number) > ctx.content.seasons.under.lost.missed;
  if (!out && ((p['path'] as number[]).length || walkTo(ctx, p, spotOf(lost)))) return true;
  release(ctx, row);
  return false;
}

/** The lost one died where they waited: nobody looks for them now (the dead are found as bodies). */
function gone(ctx: SystemContext, row: EntityRow): false {
  release(ctx, row);
  row['state'] = 'gone';
  return false;
}

/** A free miner, awake and on their feet, who can get to someone missed long enough goes; one
 * person tries a row each half hour. */
function takeUp(ctx: SystemContext, p: EntityRow, row: EntityRow): boolean {
  const { world, content } = ctx;
  if ((row['by'] as number) > 0 || world.tick - (row['tried'] as number) < TRY) return false;
  if (world.tick - (row['since'] as number) < content.seasons.under.lost.missed) return false;
  if (!upright(ctx, p) || !able(content, p, content.work.mine.job)) return false;
  const lost = personOf(world, row['person'] as number);
  if (!lost || lost['status'] !== 'alive') return gone(ctx, row);
  row['tried'] = world.tick;
  if (!walkTo(ctx, p, spotOf(lost))) return false;
  stopFor(ctx, p, false);
  row['by'] = p.id;
  p['doing'] = 'search';
  ctx.emit('mine.searching', {
    causes: [row['line'] as number],
    actors: [p.id, lost.id],
    data: { name: p['name'] as string, lost: lost['name'] as string, level: lost['z'] as number },
  });
  return true;
}
