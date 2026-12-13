// The growing town's Build sheet rows (6D Slice 4, V-041, V-049): the Hall row once the town is a
// village (hidden before, Slice 4 mock-up q5), whose need cites the crowd at the moot, and the
// Lanes row from the first lane planned, each lane with its line. Pure reads of the world; every
// word is content or the engine's answer (GAME-02). No tile and no person is chosen here.
import { content } from '../content/index.ts';
import {
  buildWantOf,
  dirFrom,
  greenOf,
  hallTiles,
  HALL_KIND,
  haveOf,
  LANE_KIND,
  mootsOf,
  newHallOf,
  plansOf,
  roadsOf,
  sizeOf,
  stageOf,
  rectOf,
  type WorldState,
} from '../engine/index.ts';
import type { PastureRow } from './protocol-flock.ts';
import type { RoadsRow } from './protocol-build.ts';
import { clockView } from './views.ts';

export const wantOf = (world: WorldState, kind: string) => {
  const { level } = buildWantOf(world, content, kind);
  return { level, word: content.work.priority.words[level - 1] ?? '' };
};

/** "at the moot on Day 7 of Mistmonth 9 came and 1 stood outside the door; the hall holds 8". */
function crowdWords(world: WorldState): string {
  const places = hallTiles(world, content).length;
  const m = mootsOf(world)
    .filter((r) => r['kind'] === 'moot' && r['state'] === 'held')
    .filter((r) => (r['outside'] as number[]).length > 0)
    .at(-1);
  if (!m) return `nobody has stood outside the hall at a moot yet; it holds ${places}`;
  const c = clockView(m['at'] as number);
  const came = (m['there'] as number[]).length + (m['outside'] as number[]).length;
  const out = (m['outside'] as number[]).length;
  return `at the moot on Day ${c.day} of ${c.monthName} ${came} came and ${out} stood outside the door; the hall holds ${places}`;
}

/** The Hall row: shown from the stage that opens it, or while a new hall is planned. */
export function hallRow(world: WorldState): PastureRow | undefined {
  const def = content.town.hall;
  const opens = content.town.stages.findIndex((s) => s.id === def.stage);
  const fresh = newHallOf(world);
  if (!fresh && stageOf(world, content).index < opens) return undefined;
  const want = wantOf(world, HALL_KIND);
  const need = crowdWords(world);
  if (!fresh) return { want, need };
  const state = fresh['state'] as string;
  const done = plansOf(world).some((p) => p['house'] === fresh.id && (p['done'] as number) > 0);
  const size = sizeOf(content, fresh).name;
  const dir = dirFrom(greenOf(world), rectOf(fresh));
  const how = state === 'built' ? 'built' : done ? 'being built' : 'planned, not begun';
  return {
    want,
    need,
    plan: {
      id: fresh.id,
      state,
      words: `a ${size} ${dir} of the green, its door on the green: ${how}.`,
      why: `${fresh['why'] as string}. When it is built, the old hall becomes a house again`,
      back: state === 'plan' && !fresh['sent'] && !done,
      sent: !!fresh['sent'],
    },
  };
}

/** The Lanes row: shown from the first lane planned, whatever the stage. */
export function lanesRow(world: WorldState): RoadsRow | undefined {
  if (!roadsOf(world).some((r) => r['kind'] === 'lane')) return undefined;
  const part = content.buildings.parts.find((p) => p.id === content.buildings.roads.part)!;
  const have = haveOf(world, content, part.material);
  const stone = `A lane is planned when no plot by a road is left in the town, up to ${content.town.lane.most} tiles; each tile takes ${part.cost} ${part.material}; ${have} in store.`;
  return { want: wantOf(world, LANE_KIND), stone, roads: [] };
}
