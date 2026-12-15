// Who won a brawl (6E Slice 2, V-256 q3, q2): each side draws its hurt (`blows.unhurt` per cent
// none, else light or `deep` per cent deep); the lighter wound wins, alike is a draw. The beaten
// grown-up is cowed by the winner, and so is a grown-up watcher who has seen the same winner win
// before (`blows.saw`); one cut deep remembers who did it for life (`blows.deep`), and so does one
// beaten again by a winner they were already cowed by (`blows.shamed`, 6E balance).
import type { EntityRow } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { addMemory, heldMemoriesOf, seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

export type Hurt = 'none' | 'light' | 'deep';
const RANK: Record<Hurt, number> = { none: 0, light: 1, deep: 2 };

/** One side's hurt: none at `blows.unhurt` per cent, else deep at `deep` per cent, else light. */
export function hurtOf(ctx: SystemContext, deep: number): Hurt {
  const rng = ctx.rng();
  if (rng.int(100) < ctx.content.defy.blows.unhurt) return 'none';
  return rng.int(100) < deep ? 'deep' : 'light';
}

/** After the brawl at `line` between `x` and `y` with hurts `hx` and `hy`: who won and what
 * each remembers. Returns the winner, if any. */
export function settleBlows(
  ctx: SystemContext,
  line: number,
  [x, hx]: [EntityRow, Hurt],
  [y, hy]: [EntityRow, Hurt],
): EntityRow | undefined {
  const { world, content } = ctx;
  const b = content.defy.blows;
  if (hx === 'deep') addMemory(ctx, x.id, b.deep, line, y.id);
  if (hy === 'deep') addMemory(ctx, y.id, b.deep, line, x.id);
  if (RANK[hx] === RANK[hy]) return undefined;
  const [won, lost] = RANK[hx] < RANK[hy] ? [x, y] : [y, x];
  const watchers = seenBy(world, content, won, [lost.id])
    .filter((q) => grown(world, content, q))
    .sort((a, c) => a.id - c.id);
  const cowed = watchers.filter((q) =>
    heldMemoriesOf(world, q.id).some((m) => m['memory'] === b.saw && m['about'] === won.id),
  );
  const beat = ctx.emit('defy.beat', {
    causes: [line],
    actors: [won.id, lost.id, ...cowed.map((q) => q.id)],
    data: {
      name: won['name'] as string,
      other: lost['name'] as string,
      cowed: cowed.length ? `, and ${cowed.length} who saw it again are wary of them` : '',
    },
  });
  if (grown(world, content, lost)) {
    // Beaten again by one they already stood cowed by: held for life (an avenger's wrong).
    const again = heldMemoriesOf(world, lost.id).some(
      (m) => m['memory'] === b.cowed && m['about'] === won.id,
    );
    if (again) addMemory(ctx, lost.id, b.shamed, beat, won.id);
    addMemory(ctx, lost.id, b.cowed, beat, won.id);
  }
  for (const q of watchers) addMemory(ctx, q.id, cowed.includes(q) ? b.cowed : b.saw, beat, won.id);
  return won;
}
