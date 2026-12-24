// The hall's floor and its steps (6D Slice 3, V-248): the tiles inside the hall and the rooms it
// has added, one grown-up a tile at a moot (read by colony and people). Once `town.hall.outside`
// or more stood outside at `hall.running` moots running (colony's `moot` rows, read as data), the
// hall adds a room, one a season, at any stage. From stage `hall.stage` (town state, read as data),
// once a room it added stands and is full too (V-268), the Hall row of the Build sheet wants a new
// hall of `hall.size`, sited as the tavern is, on the green's edge, citing the crowd outside; once
// it stands it is the hall and the old one a house again.
import { clockAt, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { stageSite } from './grow.ts';
import { hallOf } from './homes.ts';
import { nthOf, placeHouse, rowsOf, sizeOf } from './houses.ts';
import { HALL_KIND } from './kinds.ts';
import { partOf } from './plans.ts';
import { roomTilesAt } from './rooms.ts';
import { housesOf, inRect, outsideOf, rectOf } from './site.ts';
import { siteHall } from './tavern.ts';

/** The tiles inside the hall and the rooms added since it became the hall (not the founders'
 * bedrooms), in order; none before there is a hall. */
export function hallTiles(world: WorldState, content: EngineContent): number[] {
  const hall = hallOf(world);
  if (!hall) return [];
  const out = new Set<number>();
  for (const h of housesOf(world)) {
    const room = h['of'] === hall.id && (h['line'] as number) > (hall['hall'] as number);
    if (h['state'] !== 'built' || (h.id !== hall.id && !room)) continue;
    const r = rectOf(h);
    for (const t of roomTilesAt(world, content, r.x + 1, r.y + 1) ?? []) out.add(t);
  }
  return [...out].sort((a, b) => a - b);
}

/** The tile just outside the hall's door, where those it cannot hold stand. */
export function hallDoorstep(world: WorldState): Spot | undefined {
  const hall = hallOf(world);
  if (!hall) return undefined;
  const door = hall['door'] as number;
  const w = world.map.width;
  return outsideOf(rectOf(hall), { x: door % w, y: Math.floor(door / w), z: 0 });
}

/** A new hall's house row `inn` while planned or building: nobody's home until it is the hall. */
export const INN_HALL = 4;

/** The moots held, oldest first (colony's table, read as data). */
const heldMoots = (world: WorldState): EntityRow[] =>
  (world.entities['moot'] ?? []).filter((m) => m['kind'] === 'moot' && m['state'] === 'held');

const outsideAt = (m: EntityRow): number => (m['outside'] as number[]).length;

/** The last `hall.running` moots held, when `hall.outside` or more stood outside at each. */
export function overflowOf(world: WorldState, content: EngineContent): EntityRow[] | undefined {
  const { outside, running } = content.town.hall;
  const last = heldMoots(world).slice(-running);
  if (last.length < running || last.some((m) => outsideAt(m) < outside)) return undefined;
  return last;
}

/** Each hour: after moots running too full for the hall, it adds a room, one a season. Each
 * crowd is weighed once, so the next room waits for fresh moots. */
export function growHall(ctx: SystemContext, green: Spot): void {
  const { world, content, state } = ctx;
  const hall = hallOf(world);
  const crowd = overflowOf(world, content);
  if (!hall || hall['state'] !== 'built' || !crowd || (state['hallGrew'] ?? 0) >= crowd[0]!.id)
    return;
  // At the new hall's stage, once a room stands the next step is the new hall (planNewHall).
  if (!state['newHall'] && atHallStage(world, content) && builtRoom(world, hall)) return;
  const c = clockAt(world.tick, content.calendar);
  const season = c.year * content.calendar.seasons.length + c.season + 1;
  const rows = rowsOf(world, hall);
  if (state['hallSeason'] === season || rows.some((h) => h['state'] === 'plan')) return;
  state['hallGrew'] = crowd.at(-1)!.id;
  const site = stageSite(ctx, hall, green);
  // Hemmed in: no room can be added, so a full hall counts as its room full (planNewHall).
  if (!site) {
    state['hallHemmed'] = crowd.at(-1)!.id;
    return;
  }
  state['hallSeason'] = season;
  const { outside, running } = content.town.hall;
  const line = ctx.emit('build.hallRoom', {
    causes: [...crowd.map((m) => m['line'] as number), hall['hall'] as number].filter((l) => l > 0),
    data: {
      ...{ running: String(running), outside: String(outside) },
      ...{ nth: nthOf(rows.length), side: site.side },
    },
  });
  placeHouse(
    ctx,
    site,
    content.buildings.house.stage,
    partOf(content, hall['wall'] as string)!,
    line,
    {
      why: `the flattest side of the hall: ${site.rise} m of rise`,
      of: hall.id,
      skip: (x, y) => rows.some((h) => inRect(rectOf(h), x, y)),
    },
  );
}

/** The houses the Hall row builds (lanes.ts `planRank`, slack.ts): the new hall (house row `inn`
 * `INN_HALL`) and the rooms the hall has added since it became the hall (not the founders'). */
export function hallWork(world: WorldState): EntityRow[] {
  const hall = hallOf(world);
  return housesOf(world).filter(
    (h) =>
      (h['inn'] === INN_HALL && h['state'] !== 'sent') ||
      (!!hall &&
        h['of'] === hall.id &&
        h.id !== hall.id &&
        (h['line'] as number) > (hall['hall'] as number)),
  );
}

/** The new hall's house row, planned or built, until it becomes the hall. */
export const newHallOf = (world: WorldState): EntityRow | undefined =>
  housesOf(world).find((h) => h['inn'] === INN_HALL && h['state'] !== 'sent');

/** "6 of 13 standing outside the door at the last moot", and that moot's line, from the latest
 * moot anyone stood outside. */
function crowdOf(world: WorldState): { words: string; line: number } | undefined {
  const m = heldMoots(world)
    .filter((x) => outsideAt(x) > 0)
    .at(-1);
  if (!m) return undefined;
  const came = (m['there'] as number[]).length + outsideAt(m);
  return {
    words: `${outsideAt(m)} of ${came} standing outside the door at a moot`,
    line: m['line'] as number,
  };
}

/** Whether the town has reached the new hall's stage (town state, read as data). */
function atHallStage(world: WorldState, content: EngineContent): boolean {
  const at = content.town.stages.findIndex((s) => s.id === content.town.hall.stage);
  return at >= 0 && (world.systems['town']?.['stage'] ?? 0) >= at;
}

/** The latest room the hall has added and that stands (V-268: the room comes first). */
const builtRoom = (world: WorldState, hall: EntityRow): EntityRow | undefined =>
  housesOf(world)
    .filter(
      (h) =>
        h['of'] === hall.id &&
        h['state'] === 'built' &&
        (h['line'] as number) > (hall['hall'] as number),
    )
    .at(-1);

/** Each hour from the hall's stage: with the Hall row at 1 to 3, once a room the hall added stands
 * and moots since have overflowed it too (V-268), the colony sites a new hall; once it has moved
 * in, never again. `again` after a send-back. */
export function planNewHall(ctx: SystemContext, green: Spot, again = false): void {
  const { world, content, state } = ctx;
  const hall = hallOf(world);
  if (!hall || state['newHall'] || newHallOf(world)) return;
  const def = content.town.hall;
  if (!atHallStage(world, content)) return;
  const room = builtRoom(world, hall);
  const full = overflowOf(world, content);
  const hemmed = !!state['hallHemmed'];
  if (!full || (!hemmed && (!room || full[0]!['line']! <= room['built']!))) return;
  const crowd = crowdOf(world);
  if (!crowd) return;
  siteHall(
    ctx,
    green,
    {
      ...{ kind: HALL_KIND, inn: INN_HALL, size: def.size, tried: 'newHallTried' },
      ...{ event: 'build.newHall', why: crowd.words, causes: [crowd.line, hall['hall'] as number] },
      purpose: 'a hall the moot fits in',
    },
    again,
  );
}

/** Each hour: a new hall built becomes the hall, and the old hall a house again. */
export function moveHall(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const next = newHallOf(world);
  const old = hallOf(world);
  if (!next || next['state'] !== 'built' || !old) return;
  const line = ctx.emit('build.hallMoved', {
    causes: [next['built'] as number, old['hall'] as number].filter((l) => l > 0),
    data: { size: sizeOf(content, next).name },
  });
  Object.assign(next, { inn: 0, hall: line });
  old['hall'] = 0;
  // Moved once; the crowds that overflowed the old hall are weighed.
  state['newHall'] = line;
  state['hallGrew'] = heldMoots(world).at(-1)?.id ?? 0;
}
