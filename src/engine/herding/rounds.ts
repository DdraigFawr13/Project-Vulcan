// A fight of rounds from minute to minute (P8 Slice 10, V-440 q2): one round a game minute, so it
// can be watched and those near can come to it. Between rounds it is one `bout` row, all of it
// plain data, so a save made mid-fight goes on as it would have; the row is gone once the fight is
// told. Those who stand in it do nothing else until then (care `danger` asks `inBout`).
import type { EntityRow, RngStream, WorldState } from '../core/index.ts';
import { addEntity, entityOf, personOf, removeEntity, tableOf } from '../entity/index.ts';
import { casterOf, giftOf, type Loosed } from '../gift/index.ts';
import { isDown } from '../health/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Bout, RaidSide } from './bout.ts';
import { noMagic } from './magic.ts';
import { FOE_TABLES } from './raidfoes.ts';

/** The spells cast in the last round of the fights under way: who cast what, at which foe. */
export const castsShown = (world: WorldState): { p: number; spell: string; on: number }[] =>
  boutsOf(world).flatMap((b) =>
    (JSON.parse(b['data'] as string) as Kept).casts
      .filter((c) => c.round === (b['round'] as number) - 1)
      .map(({ p, spell, on }) => ({ p, spell, on })),
  );

/** Those who saw a fight under way and would not strike in it. */
export const heldBack = (world: WorldState): number[] =>
  boutsOf(world).flatMap((b) =>
    (JSON.parse(b['data'] as string) as Kept).seers.filter(
      (id) => !(b['sides'] as number[]).includes(id),
    ),
  );

const ids = (rows: Iterable<EntityRow>): number[] => [...rows].map((r) => r.id);

/** The fights under way. */
export const boutsOf = (world: WorldState): readonly EntityRow[] => tableOf(world, 'bout');

/** The fight foe `id` is in now. */
export const boutOf = (world: WorldState, id: number): EntityRow | undefined =>
  boutsOf(world).find((b) => (b['foes'] as number[]).includes(id));

/** Whether person `id` has stood in a fight that is not over yet. */
export const inBout = (world: WorldState, id: number): boolean =>
  boutsOf(world).some((b) => (b['sides'] as number[]).includes(id));

/** What of a bout its row has no column for. */
type Kept = Pick<RaidSide, 'neighbour' | 'weapon' | 'strike' | 'sworn'> &
  Pick<Bout, 'foe' | 'said' | 'told'> & {
    up: number[];
    holding: number[];
    seers: number[];
    hurt: [number, number][];
    hits: { who: number; b: Bout['hits'][number]['b'] }[];
    ran: number[];
    held: number[];
    casts: (Omit<Bout['magic']['casts'][number], 'c'> & { p: number; spell: string })[];
    loosed: (Omit<Loosed, 'p' | 'g'> & { p: number })[];
    broken: number;
  };

function pack(bout: Bout): string {
  const { side, magic: m } = bout;
  const kept: Kept = {
    ...{ neighbour: side.neighbour, weapon: side.weapon, strike: side.strike },
    ...(side.sworn !== undefined && { sworn: side.sworn }),
    ...{ foe: bout.foe, said: bout.said, told: bout.told, seers: ids(bout.seers) },
    ...{ up: [...bout.up], holding: [...bout.holding], hurt: [...bout.hurt] },
    hits: bout.hits.map(({ who, b }) => ({ who: who.id, b })),
    ...{ ran: [...m.ran], held: [...m.held], broken: m.broken },
    casts: m.casts.map(({ c, ...how }) => ({ p: c.p.id, spell: c.spell, ...how })),
    loosed: m.loosed.map(({ p, g: _g, ...l }) => ({ ...l, p: p.id })),
  };
  return JSON.stringify(kept);
}

/** The round is over and the fight goes on: kept in its row, its side standing where they are. */
export function keepBout(ctx: SystemContext, bout: Bout): void {
  const { world } = ctx;
  const { side, standers, round } = bout;
  for (const q of standers)
    if (!isDown(world, q.id)) Object.assign(q, { doing: 'stand', path: [] });
  const now = { round, sides: ids(standers), data: pack(bout) };
  const row = boutOf(world, side.raiders[0]!.id);
  if (row) Object.assign(row, now);
  else
    addEntity(world, 'bout', {
      ...{ kind: bout.foe.kind, x: side.at.x, y: side.at.y, from: bout.from },
      ...{ foes: ids(side.raiders), cause: side.cause, ...now },
    });
}

/** The fight foe `id` is in is over, or broken off: its row goes, and those who stood are free. */
export function endBout(world: WorldState, id: number): void {
  const row = boutOf(world, id);
  if (!row) return;
  removeEntity(world, 'bout', row.id);
  for (const q of (row['sides'] as number[]).map((p) => personOf(world, p)))
    if (q?.['doing'] === 'stand') q['doing'] = '';
}

const foeRow = (world: WorldState, id: number): EntityRow | undefined => {
  for (const t of FOE_TABLES) {
    const r = entityOf(world, t, id);
    if (r) return r;
  }
  return undefined;
};

/** The fight of `row` taken up for its next round; one who died or went down meanwhile holds no more. */
export function takeUpBout(ctx: SystemContext, rng: RngStream, row: EntityRow): Bout {
  const { world } = ctx;
  const k = JSON.parse(row['data'] as string) as Kept;
  const person = (id: number) => personOf(world, id)!;
  const raiders = (row['foes'] as number[]).flatMap((id) => foeRow(world, id) ?? []);
  const fit = (id: number) => person(id)['status'] === 'alive' && !isDown(world, id);
  return {
    side: {
      ...{ neighbour: k.neighbour, raiders, weapon: k.weapon, strike: k.strike },
      ...{ at: { x: row['x'] as number, y: row['y'] as number }, cause: row['cause'] as number },
      ...(k.sworn !== undefined && { sworn: k.sworn }),
    },
    ...{ rng, foe: k.foe, said: k.said, told: k.told, round: row['round'] as number },
    ...{ from: row['from'] as number, hurt: new Map(k.hurt), up: new Set(k.up) },
    standers: (row['sides'] as number[]).map(person),
    seers: k.seers.map(person),
    holding: new Set(k.holding.filter(fit)),
    hits: k.hits.map(({ who, b }) => ({ who: person(who), b })),
    deep: deepOf(ctx),
    magic: {
      ...noMagic(),
      ...{ ran: new Set(k.ran), held: new Set(k.held), broken: k.broken },
      casts: k.casts.map(({ p, spell, ...how }) => ({
        ...{ c: casterOf(ctx, person(p), spell), ...how },
      })),
      loosed: k.loosed.map((l) => ({ ...l, p: person(l.p), g: giftOf(world, l.p)! })),
    },
  };
}

/** The severity from which a wound breaks one who stands, or puts a raider down. */
export const deepOf = ({ content }: Pick<SystemContext, 'content'>): number =>
  content.health.severities.findIndex((s) => s.id === content.fight.break.deep);
