// The sleeping draught (P7 Slice 6, V-343 q1 and defaults): at `sleep.hour`, each grown-up asleep
// whose rest is under `sleep.below` takes one from the store, if it holds one, and wakes rested
// (rest to the full). One in `wrong` goes wrong: they sleep the day away (people `mind.ts` reads
// `sleptUntil`). A child never takes one (no cost falls on a child); the burnt-out's worn rest is
// not mended (needs keep its rate). Draughts are not spells: a warded door never stops one.
import { clockAt, pronouns, TICKS_PER_DAY, TICKS_PER_HOUR, keyed } from '../core/index.ts';
import type { EntityRow } from '../core/index.ts';
import { darkActs } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { takeFrom } from '../goods/index.ts';
import { changeNeed, needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { people } from '../band/index.ts';
import { storeStacks } from './still.ts';

const SLEEP = keyed('sleep#');

/** The tick until which `p` sleeps after a draught gone wrong (0 for none). */
export const sleptUntil = (ctx: SystemContext, p: EntityRow): number =>
  ctx.world.systems['cunning']?.[SLEEP(p.id)] ?? 0;

/** The rest row of a grown-up asleep and worn enough for a draught (not the burnt-out's). */
function worn(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  if (p['status'] !== 'alive' || p['doing'] !== 'sleep' || !grown(world, content, p)) return;
  if (darkActs(world, content, p.id).worn) return;
  const rest = needOf(world, p.id, 'rest');
  return rest && (rest['value'] as number) < content.cunning.still.sleep.below ? rest : undefined;
}

/** The bedtime round of sleeping draughts. */
export function sleepHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const def = content.cunning.still;
  const kind = def.recipes.find((r) => r.id === 'sleep')?.makes ?? '';
  const st = world.systems['cunning']!;
  for (const k of Object.keys(st)) if (k.startsWith('sleep#') && st[k]! <= world.tick) delete st[k];
  if (clockAt(world.tick, content.calendar).hour !== def.sleep.hour) return;
  for (const p of people(world)) {
    const rest = worn(ctx, p);
    if (!rest) continue;
    const stack = storeStacks(world, kind)[0];
    if (!stack) return;
    const made = stack['made'] as number;
    takeFrom(world, stack, 1);
    changeNeed(content, rest, content.life.scale);
    let how = def.words['deep'] ?? '';
    if (ctx.rng().int(100) < def.wrong) {
      const day = world.tick - (world.tick % TICKS_PER_DAY) + TICKS_PER_DAY;
      st[`sleep#${p.id}`] = day + def.sleep.till * TICKS_PER_HOUR;
      how = (def.words['late'] ?? '').replace('{they}', pronouns(p).they);
    }
    ctx.emit('still.slept', {
      causes: [made].filter((c) => c > 0),
      actors: [p.id],
      data: { name: p['name'] as string, how },
    });
  }
}
