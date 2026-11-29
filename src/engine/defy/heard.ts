// The year's hearings at the moot, by law (6E Slice 5): how many ended each way and the last
// three lines, kept in defy's state for the Laws sheet ("This year: 12 heard. 8 carried out; 4
// nobody there would carry out."). Counts start again at the first hearing of a new year.
import { clockAt, type WorldState } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** How a hearing ended: carried out, nobody willing, ran first, out in the woods, or spared the
 * rope and cast out instead. */
export const HEARD = ['done', 'undone', 'fled', 'woods', 'spared'] as const;
export type Heard = (typeof HEARD)[number];

const LAST = 3;

/** A hearing under `law` ended `how`, with its line. */
export function noteHeard(ctx: SystemContext, law: string, how: Heard, line: number): void {
  const s = ctx.state;
  if (!law) return;
  const year = clockAt(ctx.world.tick, ctx.content.calendar).year;
  if (s['heardYear'] !== year) {
    for (const k of Object.keys(s))
      if (k.startsWith('heard#') || k.startsWith('heardLine#')) delete s[k];
    s['heardYear'] = year;
  }
  s[`heard#${law}#${how}`] = (s[`heard#${law}#${how}`] ?? 0) + 1;
  for (let i = LAST - 1; i > 0; i -= 1) {
    const before = s[`heardLine#${law}@${i - 1}`];
    if (before) s[`heardLine#${law}@${i}`] = before;
  }
  s[`heardLine#${law}@0`] = line;
}

/** This year's hearings under `law` by how they ended, and its last three hearing lines this
 * year, newest first (none in a year with none yet). */
export function heardOf(
  world: WorldState,
  calendar: Parameters<typeof clockAt>[1],
  law: string,
): { counts: Record<Heard, number>; lines: number[] } {
  const s = world.systems['defy'] ?? {};
  const now = s['heardYear'] === clockAt(world.tick, calendar).year;
  const counts = Object.fromEntries(
    HEARD.map((h) => [h, now ? (s[`heard#${law}#${h}`] ?? 0) : 0]),
  ) as Record<Heard, number>;
  const lines = now
    ? [0, 1, 2].map((i) => s[`heardLine#${law}@${i}`] ?? 0).filter((l) => l > 0)
    : [];
  return { counts, lines };
}
