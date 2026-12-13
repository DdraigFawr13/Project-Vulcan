// The frozen river road (6F Slice 3 part 2, V-287's defaults; spec form q3): a frozen river is
// walked like any ice (paths `grid.ts`). In the first `living.ice.days` days of a thaw (the first
// day at or above freezing after a freezing one) its ice is rotten: a grown-up stepping onto it
// from the bank breaks through at the wading odds (`river.crossing.swept`), drags themselves back
// out hurt, and a few of those (`crossing.drown`) the water takes; the ice is tried once a day a
// person, so nobody is rolled again and again. Children are light enough that it holds them.
// Each line cites the day's weather spell.
import { TICKS_PER_DAY, WATER, streamFor, type EntityRow } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { die, wound } from '../health/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { isFrozen } from '../weather/index.ts';

const RIVER = WATER.indexOf('river');

/** Each hour: notes the day a thaw began (state `thawFrom`, the day plus one): the first reading
 * at or above freezing after one below it. */
export function thawWatch(ctx: SystemContext): void {
  const { world, state } = ctx;
  if (world.tick % 60) return;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const temp = (world.systems['weather']?.['temp'] as number | undefined) ?? 10;
  if (temp < 0) {
    Object.assign(state, { iceCold: 1, thawFrom: 0 });
    for (const k of Object.keys(state)) if (k.startsWith('iceTried')) delete state[k];
  } else if (state['iceCold']) Object.assign(state, { iceCold: 0, thawFrom: day + 1 });
}

/** Whether the river's ice is rotten today. */
function rotten(ctx: SystemContext): boolean {
  const from = ctx.state['thawFrom'] ?? 0;
  const day = Math.floor(ctx.world.tick / TICKS_PER_DAY);
  return from > 0 && day - (from - 1) < ctx.content.seasons.living.ice.days;
}

/** After `p` walked from (x, y): stepping onto rotten river ice from the bank may break it. */
export function rottenIce(ctx: SystemContext, p: EntityRow, x: number, y: number): void {
  const { world, content } = ctx;
  const map = world.map;
  if (p['z'] !== 0 || (x === p['x'] && y === p['y'])) return;
  const i = (p['y'] as number) * map.width + (p['x'] as number);
  if (map.water[i] !== RIVER || map.water[y * map.width + x] === RIVER) return;
  if (!isFrozen(map, i) || !rotten(ctx) || !grown(world, content, p)) return;
  const day = Math.floor(world.tick / TICKS_PER_DAY) + 1;
  const tried = `iceTried${p.id}`;
  if (ctx.state[tried] === day) return;
  ctx.state[tried] = day;
  const odds = content.seasons.river.crossing;
  const rng = streamFor(world, 'river');
  if (!rng.chance(odds.swept)) return;
  const dial = content.seasons.living.ice;
  const spell = (world.systems['weather']?.['spell'] as number) || 0;
  const data = { name: p['name'] as string };
  if (rng.chance(odds.drown)) {
    const line = ctx.emit('people.iceTook', {
      causes: [spell].filter((l) => l > 0),
      actors: [p.id],
      data,
    });
    die(ctx, p, dial.drowned, [line]);
    return;
  }
  Object.assign(p, { x, y, path: [] });
  const line = ctx.emit('people.iceBroke', {
    causes: [spell].filter((l) => l > 0),
    actors: [p.id],
    data,
  });
  const part = rng.pick(content.health.parts.map((q) => q.id));
  const hurt = { part, kind: 'crush', severity: 'light', what: dial.what, where: 'river' };
  wound(ctx, p, { ...hurt, place: 'in' }, [line], false);
}
