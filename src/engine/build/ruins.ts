// Empty homes and ruins (6D Slice 7 part B, V-258 q3, q4). Each day a home (a house that was
// someone's: P5.14) nobody lives in stands cold, with a line; after `town.ruin.days` days empty,
// while no household waits for a home, its roof falls in and it is a ruin, with a line a tale is
// told of, held first by those who knew the household. A ruin stands; a household that needs a
// home takes a free one that sleeps them before a new one is planned (homes.ts), a ruin too, whose
// roof the thatchers then mend (roofs.ts). Those whose home is near a ruin keep a small sorrow.
// The home's state lives in table `home`, so the house rows stay as they are.
import { list, TICKS_PER_DAY, type EngineContent, type EntityRow } from '../core/index.ts';
import type { WorldState } from '../core/index.ts';
import { addEntity, alive, entityOf, people, tableOf, type Schemas } from '../entity/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { homeFor, householdOf, rowsOf, sleepsIn } from './beds.ts';
import { bedsOf, sizeOf } from './houses.ts';
import { outgrownHome } from './outgrown.ts';
import { housesOf, rectOf } from './site.ts';

export const RUIN_TABLES: Schemas = {
  /** A home's last household (`house` its main row): their words ("Vigvald's") and ids, the tick
   * it stood empty from (0 while lived in), the line it stood cold on, and the line its roof fell
   * in on (0: no ruin, or mended once taken). */
  home: { house: 'entity', was: 'text', knew: 'ints', empty: 'int', cold: 'event', ruin: 'event' },
};

const homeRow = (world: WorldState, house: number): EntityRow | undefined =>
  tableOf(world, 'home').find((r) => r['house'] === house);

/** Whether house main row `main` is a ruin. */
export const isRuin = (world: WorldState, main: EntityRow): boolean =>
  ((homeRow(world, main.id)?.['ruin'] as number | undefined) ?? 0) > 0;

/** Every ruin's main house row. */
export const ruinsOf = (world: WorldState): EntityRow[] =>
  housesOf(world).filter((h) => !h['of'] && isRuin(world, h));

/** Built houses that are or were homes: not the hall, the tavern, the school or a sick-house. */
const homesOf = (world: WorldState): EntityRow[] =>
  housesOf(world).filter(
    (h) => !h['of'] && h['state'] === 'built' && !h['hall'] && !h['inn'] && !h['sick'],
  );

/** Still of the valley: alive, or away on a trip or far work and coming back. */
const living = (world: WorldState, id: number): boolean =>
  ['alive', 'away'].includes(entityOf(world, 'person', id)?.['status'] as string);

/** The living household whose home it is, if any. */
function ownersOf(world: WorldState, main: EntityRow): number[] {
  const owner = main['owner'] as number;
  return owner && living(world, owner) ? householdOf(world, owner) : [];
}

/** Whether anyone is waiting for a home of their own. */
const waiting = (world: WorldState): boolean =>
  !!outgrownHome(world) ||
  alive(world).some((p) => (p['wants'] || p['wantsFrom']) && !homeFor(world, p.id));

/** The line a household was lost on: the latest death or leaving among `ids`. */
function lostLine(world: WorldState, ids: readonly number[]): number {
  const deaths = tableOf(world, 'body')
    .filter((b) => ids.includes(b['person'] as number))
    .map((b) => (b['died'] as number) || 0);
  const left = tableOf(world, 'leaving')
    .filter((r) => ids.includes(r['person'] as number))
    .map((r) => r['line'] as number);
  return Math.max(0, ...deaths, ...left);
}

const namesOf = (world: WorldState, ids: readonly number[]): string =>
  list(ids.map((id) => entityOf(world, 'person', id)?.['name'] as string).filter(Boolean));

/** Those who knew household `knew`: its members still living, and the living close to one. */
function knewOf(world: WorldState, knew: readonly number[]): number[] {
  const close = tableOf(world, 'bond')
    .filter((b) => (b['close'] as number) > 0)
    .flatMap((b) => {
      if (knew.includes(b['a'] as number)) return [b['b'] as number];
      return knew.includes(b['b'] as number) ? [b['a'] as number] : [];
    });
  return alive(world)
    .filter((p) => knew.includes(p.id) || close.includes(p.id))
    .map((p) => p.id);
}

/** A home nobody lives in now: one line saying it stands cold. */
function goCold(ctx: SystemContext, main: EntityRow, row: EntityRow): void {
  const { world } = ctx;
  const knew = row['knew'] as number[];
  const lost = lostLine(world, knew);
  const since = lost ? '' : ctx.content.town.ruin.movedOut;
  row['empty'] = world.tick;
  row['cold'] = ctx.emit('build.homeCold', {
    causes: [lost || (main['moved'] as number) || (main['built'] as number)].filter((l) => l > 0),
    data: { whose: row['was'] as string, since },
  });
}

/** A year cold and nobody waiting for a home: the roof falls in, and it is a ruin. */
function fallIn(ctx: SystemContext, main: EntityRow, row: EntityRow): void {
  const { world } = ctx;
  const knew = row['knew'] as number[];
  row['ruin'] = ctx.emit('build.ruin', {
    causes: [row['cold'] as number].filter((l) => l > 0),
    actors: knewOf(world, knew),
    data: { whose: row['was'] as string, names: namesOf(world, knew) },
  });
  for (const h of rowsOf(world, main)) Object.assign(h, { roof: '', thatcher: 0 });
}

/** Each day: a home lived in keeps its household's name; one nobody lives in stands cold, then
 * falls to ruin; those living beside a ruin feel it. */
export function tendHomes(ctx: SystemContext): void {
  const { world, content } = ctx;
  const def = content.town.ruin;
  const sleeping = new Set(
    alive(world)
      .map((p) => sleepsIn(world, content, p.id)?.id)
      .filter((id) => id !== undefined),
  );
  for (const main of homesOf(world)) {
    const owners = ownersOf(world, main);
    let row = homeRow(world, main.id);
    if (owners.length) {
      const was = `${namesOf(
        world,
        owners.filter((id) => !entityOf(world, 'person', id)?.['household']),
      )}'s`;
      if (!row)
        addEntity(world, 'home', { house: main.id, was, knew: owners, empty: 0, cold: 0, ruin: 0 });
      else Object.assign(row, { was, knew: owners, empty: 0, cold: 0 });
      continue;
    }
    if (!row) continue;
    // Someone sleeps there (a newcomer's bedroll): not cold; the clock starts again once they go.
    if (sleeping.has(main.id)) {
      Object.assign(row, { empty: 0, cold: 0 });
      continue;
    }
    if (!row['empty']) goCold(ctx, main, row);
    else if (!row['ruin'] && world.tick - (row['empty'] as number) >= def.days * TICKS_PER_DAY)
      if (!waiting(world)) fallIn(ctx, main, row);
  }
  besideRuins(ctx);
}

/** Those whose home is within `ruin.near` tiles of a ruin keep its small sorrow a while. */
function besideRuins(ctx: SystemContext): void {
  const { world, content } = ctx;
  const ruins = ruinsOf(world);
  if (!ruins.length) return;
  const near = content.town.ruin.near;
  const gap = (a: EntityRow, b: EntityRow) => {
    const r = rectOf(a);
    const s = rectOf(b);
    const dx = Math.max(0, s.x - (r.x + r.w - 1), r.x - (s.x + s.w - 1));
    const dy = Math.max(0, s.y - (r.y + r.h - 1), r.y - (s.y + s.h - 1));
    return Math.max(dx, dy);
  };
  for (const main of homesOf(world)) {
    const owners = ownersOf(world, main);
    const ruin = owners.length
      ? ruins.find((r) => r.id !== main.id && gap(r, main) <= near)
      : undefined;
    if (!ruin) continue;
    const line = (homeRow(world, ruin.id)?.['ruin'] as number) ?? 0;
    for (const id of owners) addMemory(ctx, id, content.town.ruin.beside, line, 0);
  }
}

/** A free home that sleeps `n` (more than `room` already slept): nobody's household lives in it
 * and nobody sleeps there; whole homes before ruins, the longest empty first. */
export function freeHome(
  world: WorldState,
  content: EngineContent,
  n: number,
  room = 0,
): { main: EntityRow; row: EntityRow } | undefined {
  const sleeping = new Set(
    people(world)
      .filter((p) => p['status'] === 'alive')
      .map((p) => sleepsIn(world, content, p.id)?.id),
  );
  return homesOf(world)
    .map((main) => ({ main, row: homeRow(world, main.id)! }))
    .filter(({ main, row }) => row && (row['empty'] as number) > 0 && !ownersOf(world, main).length)
    .filter(({ main }) => !sleeping.has(main.id))
    .filter(({ main }) => {
      const beds = bedsOf(world, content, main).room;
      return beds >= n && beds > room;
    })
    .sort(
      (a, b) =>
        Number(!!a.row['ruin']) - Number(!!b.row['ruin']) ||
        (a.row['empty'] as number) - (b.row['empty'] as number) ||
        a.main.id - b.main.id,
    )[0];
}

/** Household `ids` takes free home `free`: theirs now, a ruin mended by its next thatch. */
export function takeHome(
  ctx: SystemContext,
  free: { main: EntityRow; row: EntityRow },
  ids: readonly number[],
  causes: readonly number[],
): number {
  const { world, content } = ctx;
  const { main, row } = free;
  const ruin = (row['ruin'] as number) > 0;
  const line = ctx.emit('build.homeTaken', {
    causes: [...new Set([...causes, (row['ruin'] || row['cold']) as number])].filter((l) => l > 0),
    actors: [...ids],
    data: {
      names: namesOf(world, ids),
      move: ids.length > 1 ? 'move' : 'moves',
      size: sizeOf(content, main).name,
      whose: row['was'] as string,
      mend: ruin ? content.town.ruin.mend : '',
    },
  });
  main['owner'] = ids[0]!;
  Object.assign(row, { empty: 0, cold: 0, ruin: 0 });
  return line;
}
