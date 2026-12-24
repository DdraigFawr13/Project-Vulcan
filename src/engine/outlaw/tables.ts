// The outlaws' tables and their reads (6E Slice 3, V-261): the camp in the woods and who lives
// there. People `defy.ts` reads `campOf` to walk someone to it.
import { ofPerson, entityOf } from '../entity/index.ts';
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';
import type { Spot } from '../paths/index.ts';

export const OUTLAW_TABLES: Schemas = {
  /** One camp a valley at a time: where (its words, as "wood north of the green"), its first
   * line and tick, food in store items, the line the valley found it (0 while secret), days in a
   * row with no food, the ticks it last raided, poached, was helped and was joined, who saw it
   * strike at the lord (`tell`, with their lines `tellLines` and the deeds' words `deeds`, `|` between)
   * for the reeve's next visit, the
   * line someone told him with and who, and the tick it ended (0 while lived in). */
  camp: {
    ...{ x: 'int', y: 'int', where: 'text', line: 'event', since: 'int', food: 'int' },
    ...{ known: 'event', hungry: 'int', raided: 'int', poached: 'int', helped: 'int' },
    ...{ joined: 'int', tell: 'ints', tellLines: 'ints', told: 'event', toldBy: 'entity' },
    ...{ deeds: 'text', ended: 'int' },
  },
  /** An outlaw: who, their camp, why there (`cast` out, angry at the `lord`, or a `follow`er of
   * `leader`), the act they were cast out for (`killed` never pardoned), the line they went with
   * and the tick, `going` (walking there) or `camp`, the Lord law's setting when they went, the
   * Punishment law line a pardon was last heard under, and the tick they last begged. */
  outlaw: {
    ...{ person: 'entity', camp: 'entity', why: 'text', act: 'text', line: 'event', since: 'int' },
    ...{ state: 'text', setting: 'text', leader: 'entity', heard: 'event', begged: 'int' },
  },
};

export const outlawsOf = (world: WorldState): EntityRow[] => world.entities['outlaw'] ?? [];

/** The camp lived in now, if any. */
export const liveCamp = (world: WorldState): EntityRow | undefined =>
  (world.entities['camp'] ?? []).find((c) => !c['ended']);

/** The outlaw row of `person`, if they are one. */
export const outlawOf = (world: WorldState, person: number): EntityRow | undefined =>
  ofPerson(world, 'outlaw', person)[0];

/** Where `person` is walking to make camp, else undefined: the people's side reads it. */
export function campOf(world: WorldState, person: number): Spot | undefined {
  const r = outlawOf(world, person);
  if (r?.['state'] !== 'going') return undefined;
  const c = entityOf(world, 'camp', r['camp'] as number);
  return c ? { x: c['x'] as number, y: c['y'] as number, z: 0 } : undefined;
}

/** The camp's members living there now (not walking to it). */
export const atCamp = (world: WorldState, camp: EntityRow): EntityRow[] =>
  outlawsOf(world).filter((r) => r['camp'] === camp.id && r['state'] === 'camp');

/** Days of food at the camp for `n` mouths. */
export const daysOf = (content: EngineContent, food: number, n: number): number =>
  Math.floor(food / (content.defy.outlaw.food.eat * Math.max(1, n)));

/** " Secret: nobody knows yet." while the valley has not found the camp. */
export const secretOf = (camp: EntityRow): string =>
  camp['known'] ? '' : ' Secret: nobody knows yet.';
