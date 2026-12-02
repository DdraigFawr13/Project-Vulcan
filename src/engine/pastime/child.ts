// Children at play (6U Slice 2, V-273 q6): from `child.tagAge` a child tags along with a parent at
// a pastime within `tagReach`, a step of its skill every `every` minutes; otherwise a child plays
// within `child.near` tiles of the nearest grown-up, never alone far from home. No lines.
import { cheb, type EntityRow } from '../core/index.ts';
import { alive, personOf } from '../entity/index.ts';
import { ageOf, grown } from '../family/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { goBeside, practise, spotOf, walkTo } from '../band/index.ts';
import { skillFor } from './pick.ts';

/** A parent at a pastime within `tagReach`, on their level. */
function parentAtPlay(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const reach = ctx.content.pastimes.child.tagReach;
  const here = spotOf(p);
  return [p['mother'], p['father']]
    .map((id) => personOf(ctx.world, id))
    .find(
      (q) =>
        !!q &&
        q['status'] === 'alive' &&
        q['doing'] === 'pastime' &&
        q['z'] === here.z &&
        cheb(spotOf(q), here) <= reach,
    );
}

/** Beside the parent, learning a little of their pastime. */
function tagAlong(ctx: SystemContext, p: EntityRow, parent: EntityRow): void {
  if (cheb(spotOf(parent), spotOf(p)) > 1) {
    goBeside(ctx, p, parent['x'] as number, parent['y'] as number);
    return;
  }
  const every = ctx.content.pastimes.child.every;
  if ((ctx.world.tick + p.id) % every !== 0) return;
  practise(ctx, p, skillFor(ctx, parent['pastime'] as string), parent['pastLine'] as number);
}

/** The grown-up nearest `p` on their level. */
function nearestGrown(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const here = spotOf(p);
  let best: [number, EntityRow] | undefined;
  for (const q of alive(ctx.world)) {
    if (q['z'] !== here.z || !grown(ctx.world, ctx.content, q)) continue;
    const d = cheb(spotOf(q), here);
    if (!best || d < best[0] || (d === best[0] && q.id < best[1].id)) best = [d, q];
  }
  return best?.[1];
}

/** A wander within half of `near` round the nearest grown-up, resting between as strolls do. */
function playNear(ctx: SystemContext, p: EntityRow): boolean {
  const near = nearestGrown(ctx, p);
  if (!near) return false;
  const rest = p['rest'] as number;
  if (rest > 0 && cheb(spotOf(near), spotOf(p)) <= ctx.content.pastimes.child.near) {
    p['rest'] = rest - 1;
    return true;
  }
  const rng = ctx.rng();
  const r = Math.floor(ctx.content.pastimes.child.near / 2);
  const map = ctx.world.map;
  const x = Math.min(map.width - 1, Math.max(0, (near['x'] as number) + rng.between(-r, r)));
  const y = Math.min(map.height - 1, Math.max(0, (near['y'] as number) + rng.between(-r, r)));
  const dials = ctx.content.band.wander.rest;
  p['rest'] = rng.between(dials[0]!, dials[1]!);
  walkTo(ctx, p, { x, y, z: near['z'] as number });
  return true;
}

/** A child's free minute: tagging along, else play near a grown-up. True when it was spent so. */
export function playing(ctx: SystemContext, p: EntityRow, leisure: boolean): boolean {
  if ((p['path'] as number[]).length) return false;
  const parent = parentAtPlay(ctx, p);
  const old = ageOf(ctx.world, ctx.content, p) >= ctx.content.pastimes.child.tagAge;
  const spent = parent && old ? (tagAlong(ctx, p, parent), true) : playNear(ctx, p);
  if (spent) p['doing'] = leisure ? 'relax' : '';
  return spent;
}
