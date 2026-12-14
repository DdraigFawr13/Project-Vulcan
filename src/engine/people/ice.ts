// The frozen river road (6F Slice 3 part 2, V-287's defaults; spec form q3; fixed by V-313): a
// frozen river is walked like any ice (paths `grid.ts`). Where its ice is rotten, thin (under
// `living.ice.thin` freezing degree-days past what freezes it) and melting today, a grown-up
// stepping onto it from the bank breaks through at `ice.breaks`, drags themselves back out hurt,
// and `ice.drown` of those the water takes. The ice is tried once a day a person, and once it has
// broken the colony steps warily on it for `ice.days` days, so it takes nobody in that time.
// Children are light enough that it holds them. Each line cites the day's weather spell.
// V-313: the first rule counted every day above freezing after a frosty one as a thaw, so mild
// winters kept the ice rotten for weeks while the river was walked daily as a road.
import { TICKS_PER_DAY, WATER, streamFor, type EntityRow } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { die, wound } from '../health/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { isFrozen, tileTemperature } from '../weather/index.ts';

const RIVER = WATER.indexOf('river');
const COUNT = 0x7f;

/** Each hour: a freezing hour forgets who tried the ice today, so the keys never pile up. */
export function thawWatch(ctx: SystemContext): void {
  const { world, state } = ctx;
  if (world.tick % 60) return;
  const temp = (world.systems['weather']?.['temp'] as number | undefined) ?? 10;
  if (temp >= 0) return;
  for (const k of Object.keys(state)) if (k.startsWith('iceTried')) delete state[k];
}

/** Whether river tile `i`'s ice is rotten today: thin and melting. */
function rotten(ctx: SystemContext, i: number): boolean {
  const { content, world } = ctx;
  const map = world.map;
  const temp = (world.systems['weather']?.['temp'] as number | undefined) ?? 10;
  const thin = content.seasons.ice.river + content.seasons.living.ice.thin;
  return (map.ice[i]! & COUNT) < thin && tileTemperature(content, map, temp, i) >= 0;
}

/** Whether rotten ice breaks under `p`'s first step on it today: tried once a day a person, and
 * not while the colony is wary of it after it last broke (state `iceKnown`, that day plus one). */
function breaksUnder(ctx: SystemContext, p: EntityRow): boolean {
  const dial = ctx.content.seasons.living.ice;
  const day = Math.floor(ctx.world.tick / TICKS_PER_DAY) + 1;
  const tried = `iceTried${p.id}`;
  if (ctx.state[tried] === day) return false;
  ctx.state[tried] = day;
  const known = ctx.state['iceKnown'] ?? 0;
  if (known > 0 && day - known < dial.days) return false;
  if (!streamFor(ctx.world, 'river').chance(dial.breaks)) return false;
  ctx.state['iceKnown'] = day;
  return true;
}

/** After `p` walked from (x, y): stepping onto rotten river ice from the bank may break it. */
export function rottenIce(ctx: SystemContext, p: EntityRow, x: number, y: number): void {
  const { world, content } = ctx;
  const map = world.map;
  if (p['z'] !== 0 || (x === p['x'] && y === p['y'])) return;
  const i = (p['y'] as number) * map.width + (p['x'] as number);
  if (map.water[i] !== RIVER || map.water[y * map.width + x] === RIVER) return;
  if (!isFrozen(map, i) || !rotten(ctx, i) || !grown(world, content, p)) return;
  if (!breaksUnder(ctx, p)) return;
  const dial = content.seasons.living.ice;
  const rng = streamFor(world, 'river');
  const spell = (world.systems['weather']?.['spell'] as number) || 0;
  const data = { name: p['name'] as string };
  if (rng.chance(dial.drown)) {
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
