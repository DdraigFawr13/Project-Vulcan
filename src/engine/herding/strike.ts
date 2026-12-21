// A strike's chance (P5.4a, V-111; the fight, P8 Slice 2): by hunting skill (`folk.strike`), an
// old blade, bow or helm (P7 Slice 7) counted as so many levels more, and the weapon's speed;
// and a stalk's kill chance, a bow standing in for a spear.
import type { EntityRow } from '../core/index.ts';
import { relicGift } from '../entity/index.ts';
import { heldSpeed, skillOf, toolPercent } from '../band/index.ts';
import { arrowFor, useArrow } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { armedWith } from './courage.ts';

/** The chance (per cent) that a blow of `weapon` by `p` lands. */
export function strikeChance(ctx: SystemContext, p: EntityRow, weapon: string): number {
  const { world, content } = ctx;
  const folk = content.wild.folk;
  const jobSkill = content.jobs.find((j) => j.id === content.work.hunt.job)?.skill ?? '';
  const base = Math.min(
    folk.strike.most,
    folk.strike.base +
      folk.strike.perLevel *
        (skillOf(world, p, jobSkill) + relicGift(world, content, p.id, 'combat')),
  );
  return Math.floor((base * (heldSpeed(ctx, p.id, weapon) || 100)) / 100);
}

/** The kill chance (per cent) of a stalk by `p` (hunt.ts): skill, then their spear, or a bow's
 * (as a plain spear) when better (V-376 q4). */
export function stalkChance(ctx: SystemContext, p: EntityRow): number {
  const def = ctx.content.work.hunt;
  const level = skillOf(ctx.world, p, ctx.content.jobs.find((j) => j.id === def.job)?.skill ?? '');
  const spear = toolPercent(ctx, p.id, def.job);
  const weapon = arrowFor(ctx.world, ctx.content, p.id) ? Math.max(spear, 100) : spear;
  return Math.floor((Math.min(def.most, def.chance + def.perLevel * level) * weapon) / 100);
}

/** A stalk shot with a bow (no spear as good) uses up an arrow. */
export function stalkShot(ctx: SystemContext, p: EntityRow): void {
  const arrow = arrowFor(ctx.world, ctx.content, p.id);
  if (arrow && toolPercent(ctx, p.id, ctx.content.work.hunt.job) < 100)
    useArrow(ctx.world, p.id, arrow);
}

/** The weapon `d` strikes with now; an arrow is used up as it is loosed (each one once). */
export function loose(ctx: SystemContext, d: EntityRow): string | undefined {
  const weapon = armedWith(ctx, d);
  if (weapon && ctx.content.fight.bows.some((b) => b.arrows.includes(weapon)))
    useArrow(ctx.world, d.id, weapon);
  return weapon;
}
