// How a lean fails, each its own way (6U Slice 3, V-276 q5): fish when the lakes are fished out
// at the spring `lake.years` springs running (each lake's fish fall with each catch and come back
// `lake.spring` per cent each spring); wool when the flock is under its line for `season` days;
// timber when the standing trees within its reach fall under `third` per cent of what it opened
// with; stone never in part 1. Its ground back, a failing lean comes back; failing `goneAfter`
// days, it is gone for good (a valley turning to another lean is part 2).
import { TICKS_PER_DAY, type EntityRow, type LeanKindDef } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { landOf, lakesNear } from './land.ts';
import { quietDaily } from './quiet.ts';
import { fill, heldLeans, lakesOf, leanDef, leanRow, leanWord } from './tables.ts';

/** Starts or ends `r` failing, `why` the words, `cause` the way it fails (its kind's `fails`, or
 * `under` for making under half its bar); it comes back only from the way it failed. */
export function setFailing(
  ctx: SystemContext,
  r: EntityRow,
  failing: boolean,
  why: string,
  cause = leanDef(ctx.content, r['kind'] as string)!.fails as string,
): void {
  const def = leanDef(ctx.content, r['kind'] as string)!;
  if (failing === (r['state'] === 'failing')) return;
  if (failing) {
    const fail = ctx.emit('lean.failing', {
      causes: [(r['known'] as number) || (r['line'] as number)],
      data: { name: def.name, why },
    });
    Object.assign(r, { was: r['state'], state: 'failing', fail, since: ctx.world.tick, cause });
    return;
  }
  if (r['cause'] !== cause) return;
  ctx.emit('lean.recovered', { causes: [r['fail'] as number], data: { name: def.name, why } });
  Object.assign(r, { state: (r['was'] as string) || 'open', since: ctx.world.tick, cause: '' });
}

/** Each spring: the lakes near the green counted (fished out under `out` per cent), then each
 * lake's fish come back. */
export function springFish(ctx: SystemContext): void {
  const { world, content } = ctx;
  const def = leanDef(content, 'fish');
  const near = def ? lakesNear(world, def.opens.reach) : new Set<number>();
  const lakes = lakesOf(world);
  let [fish, full] = [0, 0];
  for (const k of near) {
    fish += lakes[k]!['fish'] as number;
    full += lakes[k]!['full'] as number;
  }
  const r = leanRow(world, 'fish');
  const { out, years, spring } = content.leans.lake;
  if (r && r['state'] !== 'gone' && def && full) {
    const low = fish * 100 < full * out ? (r['low'] as number) + 1 : 0;
    r['low'] = low;
    const why = fill(content.leans.failWords.fished, { n: fish, full });
    if (low >= years) setFailing(ctx, r, true, why);
    else if (!low) setFailing(ctx, r, false, 'the fish have come back to the lakes');
  }
  // A finished weir (6U Slice 7, V-288 q5; bigwork state read as data): fish come back faster.
  const back = (spring * (100 + (world.systems['bigwork']?.['more:fish'] ?? 0))) / 100;
  for (const l of lakes)
    l['fish'] = Math.min(
      l['full'] as number,
      (l['fish'] as number) + Math.ceil(((l['full'] as number) * back) / 100),
    );
}

/** Daily: a flock under its line for a season fails wool; back over it, wool comes back. */
function flockCheck(ctx: SystemContext, r: EntityRow, def: LeanKindDef): void {
  const { world, content } = ctx;
  const head = landOf(world, content, def);
  const least = def.opens.least;
  if (head >= least) {
    r['low'] = 0;
    setFailing(ctx, r, false, `the flock is ${head} head again`);
    return;
  }
  if (!(r['low'] as number)) r['low'] = world.tick;
  if (world.tick - (r['low'] as number) >= content.leans.season * TICKS_PER_DAY)
    setFailing(ctx, r, true, fill(content.leans.failWords.flock, { n: head, least }));
}

/** Monthly: the wood within reach under `third` per cent of what timber opened with. */
export function woodCheck(ctx: SystemContext): void {
  const { world, content } = ctx;
  const r = leanRow(world, 'timber');
  const def = leanDef(content, 'timber');
  if (!r || !def || r['state'] === 'gone' || def.fails !== 'felled') return;
  const n = landOf(world, content, def);
  const at = r['at'] as number;
  const under = n * 100 < at * (def.third ?? 33);
  const why = fill(content.leans.failWords.felled, { n, at, reach: def.opens.reach });
  setFailing(ctx, r, under, under ? why : `the wood has grown back to ${n} trees`);
}

/** Daily: flocks looked at; a lean failing `goneAfter` days is gone. */
export function failDaily(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const r of heldLeans(world)) {
    const def = leanDef(content, r['kind'] as string)!;
    if (def.fails === 'flock') flockCheck(ctx, r, def);
    quietDaily(ctx, r, def);
    if (r['state'] !== 'failing') continue;
    if (world.tick - (r['since'] as number) < content.leans.goneAfter * TICKS_PER_DAY) continue;
    const gone = ctx.emit('lean.gone', {
      causes: [r['fail'] as number],
      data: { name: def.name, word: leanWord(def, r) },
    });
    // A lean lost while known leaves "once known for" a while (V-279 q5).
    const once = r['known'] ? world.tick : 0;
    Object.assign(r, { state: 'gone', gone, known: 0, due: 0, since: world.tick, once });
  }
}
