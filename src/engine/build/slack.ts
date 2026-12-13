// The season's common work (6D Slice 3 part B, V-248): when the moot finds the week slack (colony),
// the first Build sheet kind of `moot.slack.works` with work waiting goes first for a season, then
// back to where it was. A row the player set is left where they set it.
import {
  ticksPerMonth,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { hallWork } from './hall.ts';
import { wantOf } from './houses.ts';
import { HALL_KIND, ROAD_KIND, sheetDef, WORK_KIND } from './kinds.ts';
import { roadsOf } from './roads.ts';

const wantRow = (world: WorldState, kind: string): EntityRow | undefined =>
  (world.entities['want'] ?? []).find((r) => r['kind'] === kind);

/** The road kinds the Roads row builds: a road on a worn way and the High Street (lanes, the
 * square and the cart yard go by their own rows, lanes.ts `planRank`). */
const ROADS_ROW = new Set(['', 'high']);

/** Whether a Build sheet kind has common work waiting: a road the Roads row builds planned and
 * not yet built (roads.ts states `next`, `plan`, `built`); the new hall or a room the hall
 * adds planned and not built; a big work building. */
function waiting(world: WorldState, kind: string): boolean {
  if (kind === ROAD_KIND)
    return roadsOf(world).some((r) => r['state'] === 'plan' && ROADS_ROW.has(r['kind'] as string));
  if (kind === HALL_KIND) return hallWork(world).some((h) => h['state'] === 'plan');
  // A big work building (6U Slice 7; its rows read as data).
  if (kind === WORK_KIND)
    return (world.entities['bigwork'] ?? []).some((w) => w['state'] === 'building');
  return false;
}

/** The first kind of `moot.slack.works` with work waiting, not first already and not set by the
 * player; undefined when there is none. */
export function slackWork(world: WorldState, content: EngineContent): string | undefined {
  return content.colony.moot.slack.works.find((kind) => {
    const row = wantRow(world, kind);
    if (row && !row['slack']) return false;
    return wantOf(world, content, kind).level > 1 && waiting(world, kind);
  });
}

/** Puts `kind` first on the Build sheet for a season, with `line` (the moot's) as its reason. */
export function putFirst(ctx: SystemContext, kind: string, line: number): void {
  const { world, content } = ctx;
  const { calendar } = content;
  const season = (ticksPerMonth(calendar) * calendar.monthsPerYear) / calendar.seasons.length;
  const was = wantOf(world, content, kind).level;
  const fields = { level: 1, line, slack: 1, was, until: world.tick + season };
  const row = wantRow(world, kind);
  if (row) Object.assign(row, fields);
  else addEntity(world, 'want', { kind, ...fields });
}

/** Each hour: a season's common work whose season is out goes back to where it was. */
export function endSlack(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const row of world.entities['want'] ?? []) {
    if (!row['until'] || world.tick < (row['until'] as number)) continue;
    const level = row['was'] as number;
    const line = ctx.emit('build.slackOver', {
      causes: [row['line'] as number].filter((l) => l > 0),
      data: {
        kind: sheetDef(content, row['kind'] as string).name,
        word: content.work.priority.words[level - 1]!,
      },
    });
    Object.assign(row, { level, line, until: 0 });
  }
}
