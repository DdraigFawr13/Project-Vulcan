// The colony's mood (P6.6, V-146): one word, the mean of everyone's mood worded as a person's is
// (life.json `mood`), and its biggest causes: each need under its line (how far under, by its
// weight) and each memory moving mood, summed over everyone, biggest first.
import type { EngineContent, WorldState } from '../core/index.ts';
import { hurtLineOf, memoriesOf, moodOf, needOf, sickOrHurt } from '../needs/index.ts';
import { alive } from '../entity/index.ts';

export interface MoodCause {
  /** `need`, `memory` or `hurt` (the sick and hurt, V-391), and its id. */
  kind: 'need' | 'memory' | 'hurt';
  id: string;
  /** "Hungry", "On short meals". */
  name: string;
  /** How many it touches, and the mood it moves on average, in mood points. */
  people: number;
  by: number;
  /** The newest line behind it. */
  line: number;
}

export interface ColonyMood {
  value: number;
  word: string;
  /** The word's place in life.json `mood`, 0 the best. */
  rank: number;
  causes: MoodCause[];
}

export function colonyMood(world: WorldState, content: EngineContent): ColonyMood {
  const { life } = content;
  const band = alive(world);
  const hurt = hurtOf(world, content);
  const value = band.length
    ? Math.floor(
        (band.reduce((n, p) => n + ((moodOf(world, p.id)?.['value'] as number) ?? 0), 0) -
          hurt.drop) /
          band.length,
      )
    : 0;
  const rank = Math.max(
    0,
    life.mood.findIndex((m) => value >= m.at),
  );
  const weights = life.needs.reduce((n, d) => n + d.weight, 0);
  const sums = new Map<string, MoodCause & { total: number }>();
  const add = (key: string, c: Omit<MoodCause, 'people' | 'by'>, by: number) => {
    const had = sums.get(key);
    if (had)
      Object.assign(had, {
        people: had.people + 1,
        total: had.total + by,
        line: Math.max(had.line, c.line),
      });
    else sums.set(key, { ...c, people: 1, by: 0, total: by });
  };
  for (const p of band) {
    for (const d of life.needs) {
      const n = needOf(world, p.id, d.id);
      const v = (n?.['value'] as number | undefined) ?? 0;
      if (!n || v >= d.low) continue;
      const name = d.lowWord;
      add(
        `need.${d.id}`,
        { kind: 'need', id: d.id, name, line: (n['line'] as number) ?? 0 },
        ((v - d.low) * d.weight) / weights,
      );
    }
    for (const m of memoriesOf(world, p.id)) {
      const def = content.memories.find((x) => x.id === m['memory']);
      if (!def?.mood) continue;
      const about = band.find((q) => q.id === m['about'])?.['name'] as string | undefined;
      const name = def.text.replace('{about}', about ?? 'someone');
      add(
        `memory.${def.id}`,
        { kind: 'memory', id: def.id, name, line: m['line'] as number },
        def.mood * life.memory.weight,
      );
    }
  }
  const causes = [...sums.values()]
    .map(({ total, ...c }) => ({ ...c, by: Math.round(total / Math.max(1, band.length)) }))
    .filter((c) => c.by)
    .sort(
      (a, b) => Math.abs(b.by) - Math.abs(a.by) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    )
    .slice(0, content.colony.mood.causes - (hurt.cause ? 1 : 0));
  const all = hurt.cause
    ? [{ ...hurt.cause, by: -Math.round(hurt.drop / band.length) }, ...causes]
    : causes;
  return { value, word: life.mood[rank]?.word ?? '', rank, causes: all };
}

/** The sick and hurt (V-391): each counts as no better than the top of Low (just under
 * `alerts.steady`) in the colony's mean, and heads its causes. `drop`: mood points taken off in
 * all; the cause, with the newest wound or bout line, when anyone is. */
function hurtOf(
  world: WorldState,
  content: EngineContent,
): { drop: number; cause?: Omit<MoodCause, 'by'> } {
  const { life } = content;
  const top = (life.mood.find((m) => m.word === life.alerts.steady)?.at ?? 0) - 1;
  let drop = 0;
  let people = 0;
  let line = 0;
  for (const p of alive(world)) {
    if (!sickOrHurt(world, p.id)) continue;
    const v = (moodOf(world, p.id)?.['value'] as number) ?? 0;
    drop += Math.max(0, v - top);
    people += 1;
    line = Math.max(line, hurtLineOf(world, p.id));
  }
  if (!people) return { drop };
  return { drop, cause: { kind: 'hurt', id: 'hurt', name: 'Sick or hurt', people, line } };
}
