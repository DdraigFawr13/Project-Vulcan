// What each of the dead makes for (V-434 q5): whoever robbed their grave, else whoever killed them,
// else the home of their own kin, else the green. They pass by any house a child lives in.
import { pronouns, type EntityRow } from '../core/index.ts';
import { openNear, greenOf, householdOf } from '../build/index.ts';
import { spotOf, walkTo } from '../band/index.ts';
import { alive, entityOf, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { homeHouse } from '../health/index.ts';
import { killers } from '../lives/index.ts';
import { robberOf } from '../rite/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';

export interface Goal {
  goal: 'robber' | 'killer' | 'kin' | 'green';
  /** Whom they seek (0: nobody), and by name. */
  to: number;
  name: string;
  their: string;
  /** The line that says why, else 0. */
  line: number;
  at: Spot;
}

/** The house of `p`, by its door, if no child lives there. */
function doorOf(ctx: SystemContext, p: EntityRow): Spot | undefined {
  const { world, content } = ctx;
  const home = homeHouse(world, content, p);
  const door = (entityOf(world, 'house', home)?.['door'] as number | undefined) ?? -1;
  if (door < 0) return undefined;
  const lives = new Set(householdOf(world, p.id));
  const child = alive(world).some(
    (q) => !grown(world, content, q) && (lives.has(q.id) || homeHouse(world, content, q) === home),
  );
  if (child) return undefined;
  const W = world.map.width;
  return openNear(ctx, { x: door % W, y: Math.floor(door / W) }, 3, greenOf(world));
}

/** What the dead of grave `g` make for tonight. */
export function goalOf(ctx: SystemContext, g: EntityRow): Goal {
  const { world } = ctx;
  const dead = personOf(world, g['person'])!;
  const their = pronouns(dead).their;
  const robbed = g['robbed'] as number;
  const robber = robberOf(ctx, g) || (g['robber'] as number);
  const seek: [Goal['goal'], number, number][] = [
    ...(robber ? [['robber', robber, robbed] as [Goal['goal'], number, number]] : []),
    ...killers(world, dead).map((k): [Goal['goal'], number, number] => ['killer', k.p.id, k.line]),
    ...alive(world)
      .filter((q) => kinOf(world, dead, q.id))
      .map((q): [Goal['goal'], number, number] => ['kin', q.id, 0]),
  ];
  for (const [goal, id, line] of seek) {
    const p = personOf(world, id);
    const at = p?.['status'] === 'alive' && p.id !== dead.id ? doorOf(ctx, p) : undefined;
    if (at) return { goal, to: id, name: p!['name'] as string, their, line, at };
  }
  return { goal: 'green', to: 0, name: '', their, line: 0, at: greenOf(world) };
}

/** Sends walker `w` toward what it makes for, or as near as it can get. */
export function setOut(ctx: SystemContext, w: EntityRow): void {
  const at = { x: w['gx'] as number, y: w['gy'] as number, z: 0 };
  if (walkTo(ctx, w, at)) return;
  const near = openNear(ctx, at, 6, spotOf(w));
  if (near && walkTo(ctx, w, near)) Object.assign(w, { gx: near.x, gy: near.y });
}
