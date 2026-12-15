// The avenger's killing (6E Slice 2, V-256, DARK_PATHS design q5 and spec form q4): only at a
// stage whose acts `kill`, in the dark, when the one the grudge is against (row `about`, a grown-up)
// is up and out of doors with nobody else to see them, the avenger, awake, finds them: `kill` per
// cent an hour. The line cites the lifelong memory that opened the path and the path's own lines;
// they die of it. The body is found: their grown kin hold it against the killer for life (a feud
// can open on it), and the killer is charged for the moot under the killing law, the kin as the
// ones who name them. The path ends `killed`.
import { type EntityRow } from '../core/index.ts';
import { houseAt } from '../build/index.ts';
import { charge } from '../defy/index.ts';
import { alive, darkActs, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { die } from '../health/index.ts';
import { isDark } from '../lamp/index.ts';
import { addMemory, heldMemoriesOf, seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath } from './end.ts';
import { openPaths } from './tables.ts';

const outdoors = (ctx: SystemContext, p: EntityRow): boolean =>
  !houseAt(ctx.world, p['x'] as number, p['y'] as number);

/** The heavy or lifelong memory of `p`'s about `v` (the newest), the line the path walks back
 * to (heavy too: a slander found out, being called a witch). */
function wrongOf(ctx: SystemContext, p: EntityRow, v: EntityRow): number {
  const lasting = ctx.content.life.memory.heavy;
  const m = heldMemoriesOf(ctx.world, p.id)
    .filter((x) => x['about'] === v.id && (x['weight'] as number) >= lasting)
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
  return (m?.['line'] as number) ?? 0;
}

/** Hourly in the dark: each avenger who finds the one they hate alone kills them. */
export function killings(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (!isDark(content, world.tick)) return;
  for (const row of openPaths(world)) {
    const p = personOf(world, row['person'])!;
    const per = darkActs(world, content, p.id).kill ?? 0;
    const v = personOf(world, row['about']);
    if (!per || p['status'] !== 'alive' || p['doing'] === 'sleep' || !v) continue;
    if (v['status'] !== 'alive' || v['doing'] === 'sleep' || !grown(world, content, v)) continue;
    if (!outdoors(ctx, v) || seenBy(world, content, v, [p.id]).length) continue;
    if (ctx.rng().int(100) >= per) continue;
    kill(ctx, row, p, v);
  }
}

/** `p` kills `v` in the dark: the line, the death, the kin's grudge, the charge (also the
 * witch-hunter's, hunt.ts). */
export function kill(ctx: SystemContext, row: EntityRow, p: EntityRow, v: EntityRow): void {
  const { world, content } = ctx;
  const line = ctx.emit('dark.killed', {
    causes: [wrongOf(ctx, p, v), row['opened'] as number, row['line'] as number].filter(
      (l) => l > 0,
    ),
    actors: [p.id, v.id],
    data: { name: p['name'] as string, other: v['name'] as string },
  });
  die(ctx, v, `${p['name'] as string} killed them in the dark.`, [line]);
  const kin = alive(world)
    .filter((q) => q.id !== p.id && kinOf(world, q, v.id) && grown(world, content, q))
    .sort((a, b) => a.id - b.id);
  for (const q of kin) addMemory(ctx, q.id, content.defy.blows.killed, line, p.id);
  endPath(ctx, row, 'killed', line, `${v['name'] as string} is dead`);
  charge(ctx, p, 'killed', { caught: line, deed: line }, kin, { victim: v.id });
}
