// The Build sheet's Defences row (P8 Slice 3 part 2, V-378 q5, V-385): its level, the works the
// colony has asked (planned or standing, with the reason each was asked), what it would put up
// next and why, and tonight's guard. Pure reads of the engine's answers (GAME-02).
import { content } from '../content/index.ts';
import {
  buildWantOf,
  DEFENCE_KIND,
  findEvent,
  furnitureOf,
  nextDefence,
  people,
  type WorldState,
} from '../engine/index.ts';
import { fill } from './defenceview.ts';
import type { DefenceRow } from './protocol-defence.ts';

/** The Defences row for the Build sheet. */
export function defenceRow(world: WorldState): DefenceRow {
  const d = content.fight.defence;
  const level = buildWantOf(world, content, DEFENCE_KIND).level;
  const works = furnitureOf(world)
    .filter((f) => d.works.includes(f['kind'] as string))
    // The fence is many pieces asked on one line: one row for it, planned while any piece is.
    .sort((a, b) => Number(a['state'] === 'built') - Number(b['state'] === 'built') || a.id - b.id)
    .filter((f, n, all) => all.findIndex((g) => g['line'] === f['line']) === n)
    .sort((a, b) => a.id - b.id)
    .map((f) => {
      const kind = content.buildings.furniture.kinds.find((k) => k.id === f['kind']);
      const why = findEvent(world.log, f['line'] as number)?.data?.['why'];
      return {
        id: f.id,
        name: kind?.name ?? (f['kind'] as string),
        state: f['state'] as string,
        x: f['x'] as number,
        y: f['y'] as number,
        why: typeof why === 'string' ? why : '',
      };
    });
  const next = nextDefence(world, content);
  const open = works.some((w) => w.state === 'plan');
  const words = 'why' in next ? { why: next.why, where: next.where } : {};
  const guardBy = world.systems['people']?.['guardBy'] ?? 0;
  const guard = people(world).find((p) => p.id === guardBy)?.['name'] as string | undefined;
  return {
    want: { level, word: content.work.priority.words[level - 1] ?? '' },
    works,
    ...(open ? {} : { next: fill(d.next[next.kind], words) }),
    ...(guard && { guard: `${guard} stands guard tonight.` }),
  };
}
