// How part 2's leans fail (6U Slice 4, V-279 q4), each the way its land runs out, and any known
// lean that goes quiet: ore when every known seam of its metal is dug out and none new is found
// for a year; salt when its seam is dug out; game when the deer, boar and goats stay under half
// their start for a season; the holy spring when nobody goes to it for a year; any known lean
// making under `under` per cent of its bar in a year. Each comes back the way it failed.
import { TICKS_PER_DAY, type EntityRow, type LeanKindDef } from '../core/index.ts';
import { liveSeams, shaftFor } from '../mine/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { setFailing } from './fail.ts';
import { gameNow, holySpring, springWalk } from './finds.ts';
import { fill, heldLeans, leanDef } from './tables.ts';

/** Whether `metal` (a vein id) still has a found seam to work or a live shaft. */
const workable = (ctx: SystemContext, metal: string): boolean =>
  liveSeams(ctx.world, ctx.content, metal).length > 0 || !!shaftFor(ctx.world, metal);

/** `r`'s `low` clock: started the first day `bad`, cleared when not; whether `days` have run. */
function lowFor(ctx: SystemContext, r: EntityRow, bad: boolean, days: number): boolean {
  if (!bad) {
    r['low'] = 0;
    return false;
  }
  if (!(r['low'] as number)) r['low'] = ctx.world.tick;
  return ctx.world.tick - (r['low'] as number) >= days * TICKS_PER_DAY;
}

/** Daily: a part 2 lean looked at the way it fails. */
export function quietDaily(ctx: SystemContext, r: EntityRow, def: LeanKindDef): void {
  const { world, content } = ctx;
  const words = content.leans.failWords;
  const what = (r['what'] as string) || def.id;
  if (def.fails === 'seams' || def.fails === 'seam') {
    const out = !workable(ctx, def.fails === 'seam' ? content.work.cure.salt.item : what);
    const year = def.fails === 'seams' ? content.leans.goneAfter : 0;
    if (lowFor(ctx, r, out, year)) setFailing(ctx, r, true, fill(words[def.fails], { what }));
    else if (!out) setFailing(ctx, r, false, `a seam of ${what} is there to work again`);
  } else if (def.fails === 'hunted') {
    const [n, at] = [gameNow(world, content), r['at'] as number];
    const low = n * 2 < at;
    if (lowFor(ctx, r, low, content.leans.season))
      setFailing(ctx, r, true, fill(words.hunted, { n, at }));
    else if (!low) setFailing(ctx, r, false, `the deer, boar and goats are back to ${n}`);
  } else if (def.fails === 'unvisited') {
    // Counted once it is known (pilgrims come) or near enough for a walk; a far spring nobody
    // has heard of waits to be talked of.
    if (!r['known'] && !springWalk(world, content)) r['seen'] = world.tick;
    const out = world.tick - (r['seen'] as number) >= content.leans.goneAfter * TICKS_PER_DAY;
    if (out) setFailing(ctx, r, true, words.unvisited);
    else setFailing(ctx, r, false, 'people go to the spring again');
  }
}

/** Hourly: anyone standing within `visit.near` of the holy spring visits it. */
export function springVisits(ctx: SystemContext): void {
  const { world, content } = ctx;
  const r = heldLeans(world).find(
    (l) => leanDef(content, l['kind'] as string)?.fails === 'unvisited',
  );
  const at = r && holySpring(world, content);
  if (!r || !at) return;
  const near = content.leans.visit.near;
  const there = (world.entities['person'] ?? []).some(
    (p) =>
      p['status'] === 'alive' &&
      p['z'] === 0 &&
      Math.max(Math.abs((p['x'] as number) - at.x), Math.abs((p['y'] as number) - at.y)) <= near,
  );
  if (there) r['seen'] = world.tick;
}

/** The year's turn: a known lean whose year made under `under` per cent of its bar fails; one
 * failing for it comes back once a year makes that much again. */
export function underBar(ctx: SystemContext): void {
  const { world, content } = ctx;
  const under = content.leans.under;
  for (const r of heldLeans(world)) {
    const def = leanDef(content, r['kind'] as string)!;
    const n = r['last'] as number;
    const low = n * 100 < def.known.bar * under;
    if (low && r['state'] === 'known')
      setFailing(
        ctx,
        r,
        true,
        fill(content.leans.failWords.under, { n, bar: def.known.bar }),
        'under',
      );
    else if (!low) setFailing(ctx, r, false, `${n} this year`, 'under');
  }
}
