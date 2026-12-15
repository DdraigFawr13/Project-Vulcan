// Read the rain, read the sky and calm (P7 Slice 3 part 4, V-332 defaults), cast at the work in
// hand (cast.ts). A water or air Gifted at the farm or the flock on a day the weather will turn
// wet (the weather's daily flag, drawn at midnight) reads it in time to cover the cut hay lying
// in swaths: that day's rain spoils none of it (half strength: half as much, flock `hay.ts`). A
// mind Gifted at the flock while the pack is hungry enough to come calms the flock for the night:
// the pack passes it by till dawn (flock `pack.ts`, a `flock.calmHeld` line citing the cast). A water Gifted beside a foul well, at its
// cleaning or at the work of the gift, sweetens it at once (build `wellCleaned`).
import { TICKS_PER_DAY, TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { foulWells, wellCleaned, wellOfFoul } from '../build/index.ts';
import { CLEAN_JOB } from '../crafts/index.ts';
import { flocksOf, headOf } from '../flock/index.ts';
import { packOf } from '../wild/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Target } from './cast.ts';

/** The first flock (by id) for which `wants` holds. */
const flockWhere = (ctx: SystemContext, wants: (f: EntityRow) => boolean) =>
  [...flocksOf(ctx.world)].sort((a, b) => a.id - b.id).find(wants);

/** Read the rain or the sky: covers today's swaths on a day that will turn wet. */
export function readTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  const { world } = ctx;
  if (!world.systems['flock']?.['wetNow'] || world.tick % TICKS_PER_DAY === 0) return undefined;
  const out = flocksOf(world).filter(
    (f) => (f['swaths'] as number[]).length > 0 && (f['covered'] as number) < world.tick,
  );
  if (!out.length) return undefined;
  const midnight = (Math.floor(world.tick / TICKS_PER_DAY) + 1) * TICKS_PER_DAY;
  const swaths = out.reduce((n, f) => n + (f['swaths'] as number[]).length, 0);
  return {
    run: (half) => {
      for (const f of out) Object.assign(f, { covered: midnight, coverBy: half ? 500 : 1000 });
      return (ctx.content.gift.cast.words['read'] ?? '').replace('{swaths}', String(swaths));
    },
    cite: (world.systems['weather']?.['spell'] as number) || (p['took'] as number),
    tell: true,
  };
}

/** Calm: a flock left uncalmed while the pack is hungry enough to come to the valley tonight. */
export function calmTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  const { world, content } = ctx;
  const pack = packOf(world);
  const dials = content.wild.pack;
  if (!pack || (pack['hunger'] as number) < dials.visit) return undefined;
  // A folded flock is safe unless the pack is starved enough to break in (flock `pack.ts`).
  const breaks = (pack['hunger'] as number) >= content.flock.watch.breakIn;
  const flock = flockWhere(
    ctx,
    (f) =>
      headOf(world, f) > 0 && (f['calmed'] as number) <= world.tick && (!f['folded'] || breaks),
  );
  if (!flock) return undefined;
  const day = Math.floor(world.tick / TICKS_PER_DAY) * TICKS_PER_DAY;
  const dawn = day + dials.night.to * TICKS_PER_HOUR;
  const until = dawn > world.tick ? dawn : dawn + TICKS_PER_DAY;
  return {
    run: () => {
      // The cast's line is written after this; the pack's passing cites the gift row's castLine.
      Object.assign(flock, { calmed: until, calmBy: p.id });
      return content.gift.cast.words['calm'] ?? '';
    },
    cite: (pack['hungryLine'] as number) || (p['took'] as number),
    tell: true,
  };
}

/** The foul well `p` stands beside to clean or sweeten (crafts `wellclean.ts`, or the work of the
 * gift, job.ts), if any. */
function wellBeside(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const gift = p['job'] === content.gift.cast.job.id && p['what'] === 'well';
  if (!gift && p['job'] !== CLEAN_JOB) return undefined;
  if (p['doing'] !== 'work' || (p['path'] as number[]).length || p['z'] !== 0) return undefined;
  const row = foulWells(world).find((r) => r.id === (gift ? p['target'] : p['plan']));
  const well = row && wellOfFoul(world, row);
  if (!row || !well) return undefined;
  const d = Math.max(
    Math.abs((well['x'] as number) - (p['x'] as number)),
    Math.abs((well['y'] as number) - (p['y'] as number)),
  );
  return d <= 1 ? row : undefined;
}

/** Sweeten the well: a foul well they stand beside runs sweet at once. */
export function sweetTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  const row = wellBeside(ctx, p);
  if (!row) return undefined;
  return {
    run: () => {
      wellCleaned(ctx, row, p);
      return ctx.content.gift.cast.words['sweet'] ?? '';
    },
    cite: (row['line'] as number) || (p['took'] as number),
    tell: true,
  };
}
