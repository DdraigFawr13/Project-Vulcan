// The strange one's sayings (6E Slice 4, V-262 q2 A): a holder whose stage acts `uncanny`, once
// in that many days and with a grown-up awake by them to hear it, names a hidden thing that is
// true now: another grown-up's secret dark path, by its stage's sign. Only true things the game
// already holds; the hearer and the one named keep it as the tale `uncanny`, which counts toward
// the valley finding that path out (`knowing`, watch.ts). Picked on the `paths` stream.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { darkActs, far, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { defOf, openPaths } from './tables.ts';

const key = (seer: number) => `uncanny#${seer}`;

/** The secret paths of others that `seer` has not yet named. */
function hidden(ctx: SystemContext, seer: EntityRow): EntityRow[] {
  const { world, content, state } = ctx;
  return openPaths(world).filter((r) => {
    const q = personOf(world, r['person']);
    const named = state[`${key(seer.id)}@${r.id}`];
    return (
      !r['known'] &&
      !named &&
      q &&
      q.id !== seer.id &&
      q['status'] === 'alive' &&
      grown(world, content, q)
    );
  });
}

/** Hourly: each holder who is due says what they see, if someone is by to hear it. */
export function uncanny(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  for (const row of openPaths(world)) {
    const every = darkActs(world, content, row['person'] as number).uncanny;
    const seer = personOf(world, row['person'])!;
    if (!every || seer['status'] !== 'alive' || seer['doing'] === 'sleep') continue;
    if (world.tick - (state[key(seer.id)] ?? -Infinity) < every * TICKS_PER_DAY) continue;
    const ear = seenBy(world, content, seer)
      .filter((q) => grown(world, content, q))
      .sort((a, b) => far(seer, a) - far(seer, b) || a.id - b.id)[0];
    const told = ear && hidden(ctx, seer).filter((r) => r['person'] !== ear.id);
    if (!ear || !told?.length) continue;
    const what = told[ctx.rng().int(told.length)]!;
    const q = personOf(world, what['person'])!;
    const def = defOf(content, what);
    ctx.emit('dark.uncanny', {
      causes: [row['line'] as number, what['line'] as number],
      actors: [q.id, seer.id, ear.id],
      data: {
        ...{
          name: q['name'] as string,
          seer: seer['name'] as string,
          hearer: ear['name'] as string,
        },
        ...{ said: def.stages[what['stage'] as number]!.sign, path: def.id },
      },
    });
    state[key(seer.id)] = world.tick;
    state[`${key(seer.id)}@${what.id}`] = 1;
  }
}
