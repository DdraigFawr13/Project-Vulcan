// The carved stone (6E Slice 7, V-327 q4): once a year (`marks.stone.day` of the year, at `hour`),
// the most-told story held by over `share` per cent of the living grown-ups is carved on a stone
// by the green, if the store has `count` of `item` and it has no stone yet. Nobody is chosen: the
// valley's own telling picks the tale, never an everyday one (`skip`: a hall supper, 6E balance).
import { clockAt, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { addEntity, alive, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { fromStore, storeCounts } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { storiesOf, taleText, taleDef } from '../tales/index.ts';
import { besideGreen, stonesOf } from './tables.ts';

/** Whether it is the hour to carve this year's stone. */
export function carvingHour(ctx: SystemContext): boolean {
  const { calendar } = ctx.content;
  const s = ctx.content.tales.marks.stone;
  const c = clockAt(ctx.world.tick, calendar);
  const day =
    Math.floor(ctx.world.tick / TICKS_PER_DAY) % (calendar.daysPerMonth * calendar.monthsPerYear);
  return day === s.day && c.hour === s.hour;
}

/** The story most told, held by over `share` per cent of the grown-ups, with no stone yet. */
function yearsTale(ctx: SystemContext): EntityRow | undefined {
  const { world, content } = ctx;
  const grownUps = new Set(
    alive(world)
      .filter((p) => grown(world, content, p))
      .map((p) => p.id),
  );
  if (!grownUps.size) return undefined;
  const carved = new Set(stonesOf(world).map((r) => r['story']));
  const held = new Map<number, number>();
  for (const t of tableOf(world, 'tale'))
    if (grownUps.has(t['person'] as number))
      held.set(t['story'] as number, (held.get(t['story'] as number) ?? 0) + 1);
  const { share, skip } = content.tales.marks.stone;
  return storiesOf(world)
    .filter((s) => !carved.has(s.id) && !skip.includes(s['tale'] as string))
    .filter((s) => taleDef(content, s['tale'] as string))
    .filter((s) => (held.get(s.id) ?? 0) * 100 > grownUps.size * share)
    .sort((a, b) => (b['told'] as number) - (a['told'] as number) || a.id - b.id)[0];
}

/** This year's stone, if a tale is held widely enough and the store has the stone. */
export function carveStone(ctx: SystemContext): void {
  const { world, content } = ctx;
  const s = content.tales.marks.stone;
  const story = yearsTale(ctx);
  if (!story || (storeCounts(world, [s.item]).get(s.item) ?? 0) < s.count) return;
  const at = besideGreen(world, content, 3, 9);
  if (!at) return;
  fromStore(world, s.item, s.count);
  const year = clockAt(world.tick, content.calendar).year;
  const line = ctx.emit('mark.carved', {
    causes: [story['event'] as number].filter((l) => l > 0),
    data: { tale: taleText(content, story, taleDef(content, story['tale'] as string)!.truth) },
  });
  addEntity(world, 'stone', { story: story.id, x: at.x, y: at.y, line, year });
}
