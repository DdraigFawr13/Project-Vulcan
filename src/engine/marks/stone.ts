// The carved stone (6E Slice 7, V-327 q4): once a year (`marks.stone.day` of the year, at `hour`),
// the most-told story held by over `share` per cent of the living grown-ups is carved on a stone
// by the green, if the store has `count` of `item` and it has no stone yet. Nobody is chosen: the
// valley's own telling picks the tale.
import { clockAt, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import { addEntity, alive, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { freeTile, fromStore, storeCounts } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { storiesOf, taleText, taleDef } from '../tales/index.ts';
import { gibbetsOf, stonesOf } from './tables.ts';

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
  const share = content.tales.marks.stone.share;
  return storiesOf(world)
    .filter((s) => !carved.has(s.id) && taleDef(content, s['tale'] as string))
    .filter((s) => (held.get(s.id) ?? 0) * 100 > grownUps.size * share)
    .sort((a, b) => (b['told'] as number) - (a['told'] as number) || a.id - b.id)[0];
}

/** A free dry tile in rings round the green, beyond the gibbets and the other stones. */
function stoneSpot(ctx: SystemContext): { x: number; y: number } | undefined {
  const g = greenOf(ctx.world);
  const taken = new Set(
    [...stonesOf(ctx.world), ...gibbetsOf(ctx.world)].map((r) => `${r['x']},${r['y']}`),
  );
  for (let r = 3; r < 9; r += 1)
    for (let dx = -r; dx <= r; dx += 1)
      for (const dy of [-r, r]) {
        const x = g.x + dx;
        const y = g.y + dy;
        if (!taken.has(`${x},${y}`) && freeTile(ctx.world, ctx.content, x, y)) return { x, y };
      }
  return undefined;
}

/** This year's stone, if a tale is held widely enough and the store has the stone. */
export function carveStone(ctx: SystemContext): void {
  const { world, content } = ctx;
  const s = content.tales.marks.stone;
  const story = yearsTale(ctx);
  if (!story || (storeCounts(world, [s.item]).get(s.item) ?? 0) < s.count) return;
  const at = stoneSpot(ctx);
  if (!at) return;
  fromStore(world, s.item, s.count);
  const year = clockAt(world.tick, content.calendar).year;
  const line = ctx.emit('mark.carved', {
    causes: [story['event'] as number],
    data: { tale: taleText(content, story, taleDef(content, story['tale'] as string)!.truth) },
  });
  addEntity(world, 'stone', { story: story.id, x: at.x, y: at.y, line, year });
}
