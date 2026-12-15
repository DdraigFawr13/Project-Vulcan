// Cleaning a fouled well (6F Slice 3 part 2, V-287's defaults): a well a flood stood over is foul
// (build `foulwell.ts`). Nobody is told to clean it: a free person able to build, whom nobody free
// who puts Building higher outranks, takes it up (`work.tookUpWell`, citing the foul line and
// their priority), walks beside it and works `living.foul.minutes`, and its water is sweet again.
// One cleaner a well; it is the builder's row, after a burial and a cold room's hearth.
import type { EntityRow } from '../core/index.ts';
import { foulWells, wellCleaned, wellOfFoul } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { able, goBeside, outranked, people, priorityLine, spotOf } from '../band/index.ts';

export const CLEAN_JOB = 'cleanwell';

const stop = (p: EntityRow): false => {
  Object.assign(p, { job: '', plan: 0, target: -1, work: 0 });
  return false;
};

/** The first fouled well nobody else is cleaning. */
function chooseWell(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const on = new Set(
    people(ctx.world)
      .filter((q) => q.id !== p.id)
      // A Gifted gone to sweeten it (gift `job.ts`) has it too.
      .flatMap((q) =>
        q['job'] === CLEAN_JOB ? [q['plan']] : q['what'] === 'well' ? [q['target']] : [],
      ),
  );
  const map = ctx.world.map;
  // A well still under the water waits until it has gone down.
  const dry = (r: EntityRow) => {
    const w = wellOfFoul(ctx.world, r);
    return !!w && !map.wet[(w['y'] as number) * map.width + (w['x'] as number)];
  };
  return foulWells(ctx.world).find((r) => !on.has(r.id) && dry(r));
}

/** Takes up cleaning a fouled well, if one waits and nobody free who puts Building higher could. */
export function takeUpWellCleaning(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const job = content.buildings.job;
  if (!foulWells(world).length || !able(content, p, job)) return false;
  if (outranked(ctx, p, job, (q) => chooseWell(ctx, q) !== undefined)) return false;
  const row = chooseWell(ctx, p);
  const well = row && wellOfFoul(world, row);
  if (!row || !well) return false;
  p['took'] = ctx.emit('work.tookUpWell', {
    causes: [row['line'] as number, priorityLine(world, p.id, job)].filter((l): l is number => !!l),
    actors: [p.id],
    data: { name: p['name'] as string, x: well['x'] as number, y: well['y'] as number },
  });
  Object.assign(p, { job: CLEAN_JOB, plan: row.id, target: -1 });
  p['work'] = content.seasons.living.foul.minutes;
  return cleaningWell(ctx, p);
}

/** One minute at the fouled well: walk beside it, then clean until the work runs out. */
export function cleaningWell(ctx: SystemContext, p: EntityRow): boolean {
  const row = foulWells(ctx.world).find((r) => r.id === p['plan']);
  const well = row && wellOfFoul(ctx.world, row);
  if (!row || !well) return stop(p);
  const [x, y] = [well['x'] as number, well['y'] as number];
  const here = spotOf(p);
  if (here.z !== 0 || Math.max(Math.abs(here.x - x), Math.abs(here.y - y)) > 1) {
    if ((p['path'] as number[] | undefined)?.length) return true;
    return goBeside(ctx, p, x, y) || stop(p);
  }
  p['work'] = (p['work'] as number) - 1;
  if ((p['work'] as number) > 0) return true;
  wellCleaned(ctx, row, p);
  stop(p);
  return true;
}
