// Knacks (P7 Slice 1, V-325 q3): a gift shows at work before anyone is taught. About once in
// gift.json `knack.perHours` hours at a job linked to their school, someone of `knack.from` or
// stronger has a knack: the next `knack.minutes` minutes of that work go at twice the pace (the
// job table runs the minute again, people `jobs.ts`); in a `made` trade the next piece comes out
// one quality step finer instead (`knackScore`). A line when a knack first shows, at most one a
// season each (so always the first); every knack is counted on the gift row.
import { clockAt, type EngineContent, type EntityRow } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { giftOf, rankOf } from './tables.ts';

/** A season's key: year and season, from 1. */
function seasonKey(ctx: SystemContext): number {
  const c = clockAt(ctx.world.tick, ctx.content.calendar);
  return c.year * ctx.content.calendar.seasons.length + c.season + 1;
}

/** Whether `p` is at work on a job linked to `school`. */
function linked(content: EngineContent, p: EntityRow, school: string): boolean {
  const job = p['job'] as string;
  return p['doing'] === 'work' && !!job && !!content.gift.jobs[school]?.includes(job);
}

function say(ctx: SystemContext, g: EntityRow, p: EntityRow, job: string, made: boolean): void {
  const { content } = ctx;
  const key = seasonKey(ctx);
  if (g['said'] === key) return;
  g['said'] = key;
  const w = content.gift.words;
  // Their work's line, else their gift's, else how they came to be here.
  const why = [p['took'], g['line'], p['bornLine'], p['stranger'], p['arrived']] as number[];
  const first = why.filter((l) => l > 0);
  ctx.emit('gift.knack', {
    causes: first.length ? first.slice(0, 2) : [ctx.world.begunEvent],
    actors: [p.id],
    data: {
      name: p['name'] as string,
      work: (content.jobs.find((j) => j.id === job)?.name ?? job).toLowerCase(),
      what: (made ? w['finer'] : w['quick']) ?? '',
    },
  });
}

/** Each hour: a knack for some of the gifted at linked work; returns the hands now quickened. */
export function knackHour(ctx: SystemContext): number {
  const { world, content } = ctx;
  const k = content.gift.knack;
  const from = rankOf(content, k.from);
  const rng = ctx.rng();
  let hands = 0;
  for (const g of world.entities['gift'] ?? []) {
    const p = personOf(world, g['person'] as number);
    if (!p || p['status'] !== 'alive' || rankOf(content, g['tier'] as string) < from) continue;
    // A knack left when the work stopped is gone.
    if (g['hand'] && g['handJob'] !== p['job']) g['hand'] = 0;
    if (linked(content, p, g['school'] as string) && rng.int(k.perHours) === 0) {
      const job = p['job'] as string;
      const made = k.made.includes(job);
      // A made trade's knack waits for the next piece; one already waiting is not doubled.
      if (made && g['piece']) continue;
      g['knacks'] = (g['knacks'] as number) + 1;
      if (made) g['piece'] = 1;
      else Object.assign(g, { hand: k.minutes, handJob: job, shown: 0 });
    }
    if ((g['hand'] as number) > 0) hands++;
  }
  return hands;
}

/** Called after a minute of work in hand: true when `p` has a knack running at that work, so the
 * minute goes again; the knack's first doubled minute says so. Costs one look at the system's
 * count when nobody has one. */
export function knackHand(ctx: SystemContext, p: EntityRow): boolean {
  const { world } = ctx;
  const st = world.systems['gift'];
  if (!st?.['hands']) return false;
  const g = giftOf(world, p.id);
  if (!g || !(g['hand'] as number)) return false;
  const on = g['handJob'] === p['job'];
  g['hand'] = on ? (g['hand'] as number) - 1 : 0;
  if (!(g['hand'] as number)) st['hands'] = Math.max(0, st['hands'] - 1);
  if (on && !g['shown']) {
    g['shown'] = 1;
    say(ctx, g, p, p['job'] as string, false);
  }
  return on;
}

/** A made piece's quality score: one step finer when `maker` has a knack waiting, which it uses,
 * saying so. */
export function knackScore(ctx: SystemContext, maker: EntityRow, score: number): number {
  const { world, content } = ctx;
  const g = giftOf(world, maker.id);
  if (!g?.['piece']) return score;
  const steps = content.buildings.furniture.quality;
  const at = steps.findIndex((q) => score >= q.at);
  const up = at > 0 ? steps[at - 1] : undefined;
  // At the top already: the knack waits for a piece it can lift.
  if (!up) return score;
  g['piece'] = 0;
  say(ctx, g, maker, maker['job'] as string, true);
  return Math.max(score, up.at);
}
