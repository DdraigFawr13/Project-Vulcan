// How far word of a path has spread (6E Slice 1 rule, shared with the person sheet in Slice 5):
// the stories of its signs (and the strange one's sayings) about the holder, and the other
// grown-ups who hold one at `dark.believe` or worse. The valley knows once they reach `dark.known`
// per cent of the others.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { alive, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';

export interface Word {
  /** The stories about the holder: their signs seen, or a strange one's saying. */
  stories: Set<number>;
  /** The other living grown-ups, and those of them who believe it. */
  others: EntityRow[];
  holds: EntityRow[];
  /** How many must believe it before the valley knows. */
  need: number;
}

/** Word of `row`'s path about its holder. */
export function wordOf(world: WorldState, content: EngineContent, row: EntityRow): Word {
  const d = content.callings.dark;
  const p = row['person'] as number;
  const tale = `${row['path'] as string}-seen`;
  const stories = new Set(
    tableOf(world, 'story')
      .filter((s) => (s['tale'] === tale || s['tale'] === 'uncanny') && s['about'] === p)
      .map((s) => s.id),
  );
  const others = alive(world).filter((q) => q.id !== p && grown(world, content, q));
  const holds = stories.size
    ? others.filter((q) =>
        tableOf(world, 'tale').some(
          (t) =>
            t['person'] === q.id &&
            stories.has(t['story'] as number) &&
            (t['level'] as number) >= d.believe,
        ),
      )
    : [];
  const need = Math.max(1, Math.ceil((d.known * others.length) / 100));
  return { stories, others, holds, need };
}
