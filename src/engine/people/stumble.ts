// The dark (6D Slice 5, V-255, mock-up q2): someone who walked this minute on the surface after
// dusk lights any lamp post they pass (lamp posts.ts), and off lit ground, out of doors, may
// stumble, 1 in `town.strains.dark.per` such minutes (stream `town`): a bruise
// (`health.hurt`, wound kind `break` at the `light` severity), counted where it happened for the
// strain `dark`, which brings lamp posts (build lampposts.ts). Never grave: it costs a few days.
import { streamFor, type EntityRow } from '../core/index.ts';
import { houseAt, noteStrain } from '../build/index.ts';
import { wound } from '../health/index.ts';
import { isDark, lightPosts, litAt } from '../lamp/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** A minute's risk in the dark for `p`, who `moved` this minute. */
export function stumbleMinute(ctx: SystemContext, p: EntityRow, moved: boolean): void {
  const { world, content } = ctx;
  if (!moved || p['z'] !== 0 || !isDark(content, world.tick)) return;
  lightPosts(ctx, p);
  const [x, y] = [p['x'] as number, p['y'] as number];
  if (litAt(world, content, x, y) || houseAt(world, x, y)) return;
  const dial = content.town.strains.dark;
  const rng = streamFor(world, 'town');
  if (rng.int(dial.per) !== 0) return;
  const hurt = wound(
    ctx,
    p,
    {
      ...{ part: rng.pick(dial.parts), kind: 'break', severity: 'light' },
      ...{ what: dial.what, where: dial.where, place: 'in' },
    },
    [],
    false,
  );
  noteStrain(world, 'dark', 1, { x, y, of: p.id, line: hurt['line'] as number });
}
