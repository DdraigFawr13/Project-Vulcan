// Blows and armour (P8 Slice 2, V-376 q4 and the round's defaults): the wound a blow leaves, by
// the weapon (content fight.json `weapons`: a tool kind, `bite` or `fists`) and the armour worn
// (`armour`: a part it covers takes a wound of a kind it stops one step lighter; a shield turns a
// share of blows). One `fight` row a fight keeps its sides, its minutes and how it ended.
import type { EntityRow, RngStream, WorldState } from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import { itemsOf } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';

export const FIGHT_TABLES: Schemas = {
  /** A fight: its foe kind (`wolf`), where, the minutes it began and ended, the foe, those who
   * fought (`sides`), the one fallen on, how it ended (`fled`, `killed`, `unhurt`, `bitten`) and
   * its line. */
  fight: {
    ...{ kind: 'text', x: 'int', y: 'int', from: 'int', to: 'int', foe: 'entity' },
    ...{ sides: 'ints', target: 'entity', ended: 'text', line: 'event' },
  },
};

export const fightsOf = (world: WorldState): EntityRow[] => world.entities['fight'] ?? [];

/** A wound a blow leaves: the part, the wound kind, the severity, and whether it is mortal. */
export interface Blow {
  part: string;
  kind: string;
  severity: string;
  mortal: boolean;
}

/** The armour `person` has on now: content `armour` items they wear (clothes, held by them) or
 * hold (a shield, owned and held). */
export function armourOf(ctx: SystemContext, person: number): readonly string[] {
  const kinds = new Set(ctx.content.fight.armour.map((a) => a.item));
  const on = itemsOf(ctx.world).filter(
    (i) =>
      kinds.has(i['kind'] as string) &&
      ((i['holder'] === person && i['state'] === 'worn') ||
        (i['owner'] === person && i['state'] === 'held')),
  );
  return [...new Set(on.map((i) => i['kind'] as string))].sort();
}

/**
 * The wound a blow of `weapon` leaves on one wearing `armour`, drawn from `rng`; undefined when a
 * shield turns it. Pure but for the draws, so the wound table can be read without a valley.
 */
export function blowOn(
  ctx: Pick<SystemContext, 'content'>,
  rng: RngStream,
  weapon: string,
  armour: readonly string[],
): Blow | undefined {
  const { content } = ctx;
  const fight = content.fight;
  const def =
    fight.weapons.find((w) => w.id === weapon) ?? fight.weapons.find((w) => w.id === 'fists')!;
  const worn = fight.armour.filter((a) => armour.includes(a.item));
  for (const a of worn) if (a.turns && rng.int(100) < a.turns) return undefined;
  const parts = weapon === 'bite' ? content.wild.folk.bite.parts : fight.parts;
  const part = rng.weighted(parts.map((p) => [p.id, p.weight] as const));
  const sevs = content.health.severities;
  let step = rng.weighted(sevs.map((_, i) => [i, def.severities[i] ?? 0] as const));
  if (worn.some((a) => a.covers.includes(part) && a.stops.includes(def.wound)))
    step = Math.max(0, step - 1);
  const sev = sevs[step]!;
  return {
    part,
    kind: def.wound,
    severity: sev.id,
    mortal: !!sev.mortal && rng.int(100) < sev.mortal,
  };
}

/** Writes the fight's row once it is fought. */
export function recordFight(
  ctx: SystemContext,
  row: { kind: string; at: EntityRow; from: number; foe: number; sides: number[]; ended: string },
  line: number,
): void {
  const { world } = ctx;
  addEntity(world, 'fight', {
    ...{ kind: row.kind, x: row.at['x'] as number, y: row.at['y'] as number, from: row.from },
    ...{ to: world.tick, foe: row.foe, sides: row.sides, target: row.at.id, ended: row.ended },
    line,
  });
}
