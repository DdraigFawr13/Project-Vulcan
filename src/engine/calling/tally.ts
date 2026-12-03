// Tallies for callings' `lines` tests (6B Bundle 6, V-189 q9): each hour the new ledger lines of
// the events a bar counts add one for the person at the named actor place, with the last such
// line, kept in the calling system's state as `<event>@<actor>#<person>` and `…!` for the line.
// For a test that counts only lines `within` days (6U Slice 5, the troublemaker's brawls) the
// ticks of the last `RING` lines are kept too, as `…~0` (newest) to `…~7`.
import { TICKS_PER_DAY, type EngineContent, type SimEvent } from '../core/index.ts';

const key = (event: string, actor: number, person: number): string => `${event}@${actor}#${person}`;

/** How many recent ticks a key keeps: a `within` test may ask at most this many lines. */
const RING = 8;

/** The events and actor places every bar counts. */
function counted(content: EngineContent): { event: string; actor: number }[] {
  return content.callings.callings.flatMap((c) =>
    c.stages
      .flatMap((s) => s.bar.flatMap((t) => [t, ...(t.or ?? [])]).filter((t) => t.test === 'lines'))
      .flatMap((t) =>
        [t.event ?? '', ...(t.events ?? [])].map((event) => ({ event, actor: t.actor ?? 0 })),
      ),
  );
}

/** Adds `fresh` lines to the tallies. */
export function tally(
  content: EngineContent,
  state: Record<string, number>,
  fresh: readonly SimEvent[],
) {
  const wanted = counted(content);
  for (const e of fresh)
    for (const w of wanted) {
      const person = e.type === w.event ? e.actors[w.actor] : undefined;
      if (person === undefined) continue;
      const k = key(w.event, w.actor, person);
      if (state[`${k}!`] === e.id) continue;
      state[k] = (state[k] ?? 0) + 1;
      state[`${k}!`] = e.id;
      for (let i = RING - 1; i > 0; i -= 1)
        if (state[`${k}~${i - 1}`] !== undefined) state[`${k}~${i}`] = state[`${k}~${i - 1}`]!;
      state[`${k}~0`] = e.tick;
    }
}

/** How many `event` lines name `person` at `actor` (only those in the last `within` days, at
 * most `RING`, when given), and the last. */
export function countOf(
  state: Record<string, number>,
  event: string,
  actor: number,
  person: number,
  within?: { days: number; now: number },
) {
  const k = key(event, actor, person);
  const last = state[`${k}!`] ?? 0;
  if (!within) return { n: state[k] ?? 0, last };
  let n = 0;
  for (let i = 0; i < RING; i += 1) {
    const at = state[`${k}~${i}`];
    if (at !== undefined && within.now - at < within.days * TICKS_PER_DAY) n += 1;
  }
  return { n, last };
}
