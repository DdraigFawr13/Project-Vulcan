// Blows and armour (P8 Slice 2, V-376 q4 and the round's defaults): the wound a blow leaves, by
// the weapon (content fight.json `weapons`: a tool kind, an arrow, `bite` or the `unarmed` one,
// with its own `parts` or the common ones) and the armour on (`armour`: a part it covers takes a
// wound of a kind it stops one step lighter; a shield turns a share of blows). One `fight` row a
// fight keeps its sides, its minutes and how it ended.
import type { EntityRow, RngStream, WorldState } from '../core/index.ts';
import { addEntity, type Schemas, ofKind } from '../entity/index.ts';
import { armsHeld } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';

export const FIGHT_TABLES: Schemas = {
  /** A fight: its foe kind (`wolf`), where, the minutes it began and ended, the foe, those who
   * fought (`sides`), the one fallen on, how it ended (`fled`, `killed`, `unhurt`, `bitten`), the
   * wounds it left (`blood`, the blood drawn on the map after, P8 Slice 3 part 4) and its line. */
  fight: {
    ...{ kind: 'text', x: 'int', y: 'int', from: 'int', to: 'int', foe: 'entity' },
    ...{ sides: 'ints', target: 'entity', ended: 'text', blood: 'count', line: 'event' },
  },
  /** A fight of rounds under way (rounds.ts): its foe kind, where, the minute it began, rounds
   * fought, the foes and those who stood, the line it cites; the rest of it as JSON. */
  bout: {
    ...{ kind: 'text', x: 'int', y: 'int', from: 'int', round: 'count', foes: 'ints' },
    ...{ sides: 'ints', cause: 'event', data: 'text' },
  },
};

export const fightsOf = (world: WorldState): EntityRow[] => world.entities['fight'] ?? [];

/** What a weapon id is called: a tool kind's name, or for an arrow the bow that shoots it. */
export function weaponName(content: SystemContext['content'], weapon: string): string {
  const bow = content.fight.bows.find((b) => b.arrows.includes(weapon));
  if (bow) return content.items.find((i) => i.id === bow.item)?.name ?? bow.item;
  return content.tools.kinds.find((t) => t.id === weapon)?.name ?? weapon;
}

/** A wound a blow leaves: the part, the wound kind, the severity, and whether it is mortal. */
export interface Blow {
  part: string;
  kind: string;
  severity: string;
  mortal: boolean;
}

/** The armour `person` has on now: content `armour` worn as clothes (`put` `worn`, held by them),
 * and, when `ready` (they chose to stand, with time to put it on), the arms they hold (`stand`). */
export function armourOf(ctx: SystemContext, person: number, ready = false): readonly string[] {
  const { world, content } = ctx;
  const on: string[] = [];
  for (const a of content.fight.armour) {
    const has =
      a.put === 'worn'
        ? ofKind(world, 'item', a.item).some((i) => i['holder'] === person && i['state'] === 'worn')
        : ready && armsHeld(world, person, a.item).length > 0;
    if (has) on.push(a.item);
  }
  return [...new Set(on)].sort();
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
    fight.weapons.find((w) => w.id === weapon) ??
    fight.weapons.find((w) => w.id === fight.unarmed)!;
  const worn = fight.armour.filter((a) => armour.includes(a.item));
  for (const a of worn) if (a.turns && rng.int(100) < a.turns) return undefined;
  const parts = def.parts ?? fight.parts;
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

/** Writes the fight's row once it is fought: where, the one fallen on (`target`), the foe, those
 * who fought, when it began and how it ended. */
export function recordFight(
  ctx: SystemContext,
  row: { kind: string; at: { x: number; y: number }; target: number; foe: number; sides: number[] },
  how: { from: number; ended: string; blood: number },
  line: number,
): void {
  const { world } = ctx;
  addEntity(world, 'fight', {
    ...{ kind: row.kind, x: row.at.x, y: row.at.y, from: how.from, to: world.tick },
    ...{ foe: row.foe, sides: row.sides, target: row.target, ended: how.ended, blood: how.blood },
    line,
  });
}
