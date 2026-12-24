// The harvest-home supper (5B Bundle 4, proposal P1, V-093, V-121): once the colony has called it
// (build/feast.ts), everyone free after work walks to the hall (else to the campfire) and waits.
// When all who can come are there, or at the last call before bed, they eat the best
// food in store together: the most filling cooked food first (stew, pottage, bread), else whatever
// food gives most. One line names what was eaten and where; everyone there remembers the feast.
// A wedding feast (P6.1, engine family) is the same supper round the fire on the green; a feast
// day's (6B, engine faith) is held round the shrine, with its rites first, and may be kept lean.
import { ofKind, entityOf } from '../entity/index.ts';
import { HEARTH, TOWN_FEAST, feastOf, hallOf, roomsOf } from '../build/index.ts';
import { clockAt, type EntityRow } from '../core/index.ts';
import { hoursOf } from '../law/index.ts';
import { itemsOf } from '../goods/index.ts';
import { isDown } from '../health/index.ts';
import { reachFrom } from '../paths/index.ts';
import { addMemories } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { eat, people, spotOf, walkTo } from '../band/index.ts';
import { holyPlace, keepHoly } from '../faith/index.ts';

/** Minutes before bed when the supper is eaten by whoever has come, unless someone is still on
 * the way; then it waits for them until the last minute before `HARD_STOP` minutes after bed, and
 * eats with whoever is there. */
const LAST_CALL = 15;
export const HARD_STOP = 60;

/** Where the supper is: the hall's floor tiles (not for a wedding), else the tiles round the first
 * hearth. */
function placeOfFeast(
  ctx: SystemContext,
  wedding: boolean,
  holy: boolean,
): { tiles: number[]; words: string } | undefined {
  const { world, content } = ctx;
  const shrine = holy ? holyPlace(ctx) : undefined;
  if (shrine) return shrine;
  const hall = wedding ? undefined : hallOf(world);
  const room = hall && roomsOf(world, content).find((r) => r.h.id === hall.id)?.room;
  if (room?.tiles.length) return { tiles: [...room.tiles], words: 'in the hall' };
  const tiles = fireRing(ctx);
  return tiles && { tiles, words: 'round the fire on the green' };
}

/** The tiles round the first hearth on the surface, where the band gathers before a hall. */
export function fireRing(ctx: SystemContext): number[] | undefined {
  const width = ctx.world.map.width;
  const fire = ofKind(ctx.world, 'furniture', HEARTH)
    .filter((f) => f['state'] === 'built' && f['z'] === 0)
    .sort((a, b) => a.id - b.id)[0];
  if (!fire) return undefined;
  const [fx, fy] = [fire['x'] as number, fire['y'] as number];
  const tiles: number[] = [];
  for (let dy = -2; dy <= 2; dy += 1)
    for (let dx = -2; dx <= 2; dx += 1) {
      const [x, y] = [fx + dx, fy + dy];
      const inside = x >= 0 && y >= 0 && x < width && y < ctx.world.map.height;
      if ((dx || dy) && inside) tiles.push(y * width + x);
    }
  return tiles;
}

/** The best food for one eater: the most filling cooked food (stew, pottage, bread), else the
 * food that gives most. */
function bestFood(ctx: SystemContext): EntityRow | undefined {
  const { content } = ctx;
  const eat = content.life.eat;
  const cooked = (i: EntityRow) => (content.items.find((d) => d.id === i['kind'])?.cooked ? 1 : 0);
  const value = (i: EntityRow) => eat[i['kind'] as string]!;
  const food = itemsOf(ctx.world).filter(
    (i) =>
      !i['holder'] &&
      eat[i['kind'] as string] !== undefined &&
      !content.life.lastResort.includes(i['kind'] as string),
  );
  return food.sort((a, b) => cooked(b) - cooked(a) || value(b) - value(a) || a.id - b.id)[0];
}

/** The stage a town feast is kept for (6D): read from the town system's state as data. */
const stageName = (ctx: SystemContext): string =>
  ctx.content.town.stages[ctx.world.systems['town']?.['stage'] ?? 0]?.name ?? '';

/** The supper's line: a wedding's, a new stage's (6D) or the harvest home's. */
const kindOf = (feast: EntityRow, couple: readonly number[]): string =>
  couple.length ? 'family.feast' : feast['holy'] === TOWN_FEAST ? 'town.feast' : 'hall.feast';

/** What the supper's line adds: the first dish, the couple wed, the stage kept. */
function extraOf(
  ctx: SystemContext,
  feast: EntityRow,
  couple: readonly number[],
  names: readonly string[],
): Record<string, string> {
  const wed = couple.map((id) => entityOf(ctx.world, 'person', id)?.['name'] as string);
  return {
    ...(names.length ? { dish: names[0]! } : {}),
    ...(couple.length ? { a: wed[0]!, b: wed[1]! } : {}),
    ...(feast['holy'] === TOWN_FEAST ? { stage: stageName(ctx) } : {}),
  };
}

/** Everyone there eats; one line, and the shared memory. */
function eatTogether(ctx: SystemContext, feast: EntityRow, words: string): void {
  const { world, content } = ctx;
  const there = (feast['there'] as number[])
    .map((id) => entityOf(world, 'person', id))
    .filter((q): q is EntityRow => !!q && q['status'] === 'alive');
  const names: string[] = [];
  for (const q of feast['lean'] ? [] : there) {
    const item = bestFood(ctx);
    if (!item) break;
    const name = content.items.find((i) => i.id === item['kind'])?.name ?? (item['kind'] as string);
    if (!names.includes(name)) names.push(name);
    eat(ctx, q, item, false);
  }
  const meal = names.length
    ? names.length === 1
      ? names[0]!
      : `${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`
    : 'what little there was';
  if ((feast['holy'] as number) > 0) {
    Object.assign(feast, { state: 'eaten', eaten: keepHoly(ctx, feast, there, meal, words) });
    return;
  }
  const couple = (feast['couple'] as number[] | undefined) ?? [];
  const line = ctx.emit(kindOf(feast, couple), {
    causes: [feast['line'] as number],
    actors: there.map((q) => q.id),
    data: { count: there.length, meal, where: words, ...extraOf(ctx, feast, couple, names) },
  });
  const memory = couple.length ? content.family.memories.feast : content.strangers.memories.feast;
  addMemories(
    ctx,
    there.map((q) => q.id),
    memory,
    line,
    couple[0] ?? 0,
  );
  Object.assign(feast, { state: 'eaten', eaten: line });
}

/** One minute out of work hours: on the way to the supper, waiting there, or eating it; false when
 * no supper is called or there is nowhere to hold it. */
export function feasting(ctx: SystemContext, p: EntityRow): boolean {
  const { world } = ctx;
  const feast = feastOf(world);
  if (!feast) return false;
  const wedding = !!(feast['couple'] as number[] | undefined)?.length;
  const place = placeOfFeast(ctx, wedding, (feast['holy'] as number) > 0);
  if (!place) return false;
  const width = world.map.width;
  const here = spotOf(p);
  const there = feast['there'] as number[];
  if (here.z === 0 && place.tiles.includes(here.y * width + here.x)) {
    if (!there.includes(p.id)) {
      feast['there'] = [...there, p.id];
      if (!feast['start']) feast['start'] = world.tick;
    }
    const coming = people(world).filter(
      (q) => q['status'] === 'alive' && !isDown(world, q.id) && q['doing'] !== 'sleep',
    );
    const all = coming.every((q) => (feast['there'] as number[]).includes(q.id));
    // Those still at work get until the last call, a quarter hour before bed; anyone already
    // walking to it is waited for, until an hour past bed at the latest.
    const clock = clockAt(world.tick, ctx.content.calendar);
    const bed = hoursOf(world, ctx.content, p.id).sleepFrom * 60;
    const now = clock.hour * 60 + clock.minute;
    const walking = coming.some(
      (q) =>
        q['doing'] === 'feast' &&
        (q['path'] as number[]).length > 0 &&
        !(feast['there'] as number[]).includes(q.id),
    );
    // The hard stop is the last minute the mind keeps a guest here (under bed + HARD_STOP).
    if (all || (now >= bed - LAST_CALL && !walking) || now >= Math.min(bed + HARD_STOP - 1, 1439))
      eatTogether(ctx, feast, place.words);
    p['path'] = [];
    return true;
  }
  if (p['doing'] === 'feast' && (p['path'] as number[]).length) return true;
  // Their own place at the table, else the next free one they can get to (a wall, the hearth or
  // water may stand on some of the tiles round a fire).
  const reach = reachFrom(ctx.content, world.map, here);
  const n = place.tiles.length;
  for (let k = 0; k < n; k += 1) {
    const to = place.tiles[(p.id + k) % n]!;
    const spot = { x: to % width, y: Math.floor(to / width), z: 0 };
    if (reach(spot)) return walkTo(ctx, p, spot);
  }
  return false;
}
