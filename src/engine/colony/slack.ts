// Slack-season work (6D Slice 3 part B, V-248, spec form q5): when over `moot.slack.idle` per cent
// of the week's work hours went idle (people's count, read as data), the moot puts one common work
// first on the Build sheet for the season (build `slackWork`, `putFirst`), one a season.
import { clockAt } from '../core/index.ts';
import { putFirst, sheetDef, slackWork } from '../build/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** At a moot held: a slack week puts the first waiting common work first, citing the moot. */
export function slackSeason(ctx: SystemContext, line: number): void {
  const { world, content, state } = ctx;
  const people = world.systems['people'] ?? {};
  const idle = people['idleMin'] ?? 0;
  const hours = people['workMin'] ?? 0;
  if (!hours || idle * 100 <= content.colony.moot.slack.idle * hours) return;
  const c = clockAt(world.tick, content.calendar);
  const season = c.year * content.calendar.seasons.length + c.season + 1;
  if (state['slackSeason'] === season) return;
  const kind = slackWork(world, content);
  if (!kind) return;
  state['slackSeason'] = season;
  const said = ctx.emit('colony.slackWork', {
    causes: [line],
    data: {
      ...{ idle: String(Math.round(idle / 60)), hours: String(Math.round(hours / 60)) },
      kind: sheetDef(content, kind).name,
    },
  });
  putFirst(ctx, kind, said);
}
