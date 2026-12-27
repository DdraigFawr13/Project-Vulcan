// Getting out of a burning house (V-383 q3): everyone inside is woken and walks out, children too;
// one who cannot stand is fetched. HARD LIMIT: no child is ever caught by a fire: a child who
// lies ill, or is still inside when the roof falls, is out at once, carried by a grown-up near if
// there is one. For a grown-up lying ill a bold one, or their own kin, may go in, and may be burned; with nobody
// to fetch them they are badly burned as the roof falls.
import type { EntityRow } from '../core/index.ts';
import { addEntity, alive, kinOf, personOf, removeEntity, tableOf } from '../entity/index.ts';
import { greenOf, houseCalled, housesOf, inRect, openNear, rectOf } from '../build/index.ts';
import { spotOf, walkTo } from '../band/index.ts';
import { cheb, pronouns } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { bodyOf, isDown, stopFor, wound } from '../health/index.ts';
import { inBout, traitsIn, upAndAbout } from '../herding/index.ts';
import { addMemory } from '../needs/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { burningNow, fetching } from './tables.ts';

/** The burning house row `p` is inside, if any. */
export function insideFire(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  if (p['z'] !== 0) return undefined;
  return burningNow(ctx.world).find(
    (t) =>
      (t['what'] === 'roof' || t['what'] === 'walls') &&
      inRect(rectOf(t), p['x'] as number, p['y'] as number),
  );
}

/** Open ground clear of the burning thing `t`, else the green: nobody is left inside. */
function outOf(ctx: SystemContext, t: EntityRow): Spot {
  const r = rectOf(t);
  const by = ctx.content.blaze.out;
  const at = { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
  const clear = { x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by };
  const green = greenOf(ctx.world);
  return openNear(ctx, at, 12, green, (x, y) => !inRect(clear, x, y)) ?? green;
}

/** Walking out of a burning house. */
export function getOut(ctx: SystemContext, p: EntityRow): boolean {
  const t = insideFire(ctx, p)!;
  if (p['doing'] !== 'getOut') {
    if (p['job'] !== 'carry') stopFor(ctx, p, false);
    Object.assign(p, { doing: 'getOut', path: [] });
  }
  if ((p['path'] as number[]).length) return true;
  const to = outOf(ctx, t);
  if (!walkTo(ctx, p, to)) Object.assign(p, to);
  return true;
}

/** `p` is out of the house, on the ground; one lying ill waits there to be carried to a bed. */
function layOut(ctx: SystemContext, p: EntityRow, t: EntityRow, line: number): void {
  Object.assign(p, outOf(ctx, t), { path: [] });
  const b = bodyOf(ctx.world, p.id);
  if (b?.['down']) Object.assign(b, { bed: 0, roll: 0, carrier: 0, found: line });
}

/** The name the fire's house goes by. */
const houseIn = (ctx: SystemContext, t: EntityRow): string => {
  const h = housesOf(ctx.world).find((r) => r.id === t['ref']);
  return h ? houseCalled(ctx, h) : '';
};

/** `by` (none: they got out by themselves) brings `p` out of `t`, with a line. */
function broughtOut(ctx: SystemContext, p: EntityRow, t: EntityRow, by?: EntityRow): void {
  const words = ctx.content.blaze.words;
  const line = ctx.emit('blaze.rescued', {
    causes: [t['line'] as number],
    actors: by ? [by.id, p.id] : [p.id],
    data: {
      name: p['name'] as string,
      house: houseIn(ctx, t),
      how: by
        ? words['carried']!.replace('{by}', by['name'] as string).replace(
            '{them}',
            pronouns(p).them,
          )
        : '',
    },
  });
  layOut(ctx, p, t, line);
  if (by) addMemory(ctx, p.id, ctx.content.blaze.memories.rescued, line, by.id);
}

/** The grown-up up and about nearest `p` within the earshot of a cry. */
function nearGrown(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const far = (q: EntityRow) => cheb(spotOf(q), spotOf(p));
  return alive(ctx.world)
    .filter((q) => q.id !== p.id && upAndAbout(ctx, q) && grown(ctx.world, ctx.content, q))
    .filter((q) => far(q) <= ctx.content.wild.folk.cry.earshot)
    .sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
}

/** A child who cannot walk is out of a burning house at once, whoever has seen the fire. */
export function childrenOut(ctx: SystemContext): void {
  for (const p of alive(ctx.world)) {
    if (!isDown(ctx.world, p.id) || grown(ctx.world, ctx.content, p)) continue;
    const t = insideFire(ctx, p);
    if (t) broughtOut(ctx, p, t, nearGrown(ctx, p));
  }
}

/** Those inside this minute: sleepers wake; for a grown-up who cannot walk, one bold or their kin,
 * awake, near and not already going in for another, goes in. */
export function seekRescue(ctx: SystemContext, blaze: EntityRow): void {
  const { world, content } = ctx;
  for (const p of alive(world)) {
    const t = insideFire(ctx, p);
    if (!t) continue;
    if (!isDown(world, p.id)) {
      if (p['doing'] === 'sleep') p['doing'] = '';
      continue;
    }
    if (tableOf(world, 'bucket').some((b) => b['who'] === p.id)) continue;
    const q = alive(world)
      .filter((r) => r.id !== p.id && upAndAbout(ctx, r) && grown(world, content, r))
      .filter((r) => !fetching(world, r.id) && !inBout(world, r.id))
      .filter((r) => cheb(spotOf(r), spotOf(p)) <= content.blaze.see.night)
      .filter((r) => kinOf(world, r, p.id) || traitsIn(ctx, r, content.wild.folk.bold).length)
      .sort((a, b) => cheb(spotOf(a), spotOf(p)) - cheb(spotOf(b), spotOf(p)) || a.id - b.id)[0];
    if (!q) continue;
    for (const b of tableOf(world, 'bucket').filter((x) => x['person'] === q.id))
      removeEntity(world, 'bucket', b.id);
    addEntity(world, 'bucket', {
      ...{ blaze: blaze.id, person: q.id, role: 'rescue', x: 0, y: 0, who: p.id },
    });
    stopFor(ctx, q, false);
    Object.assign(q, { path: [], doing: 'rescue' });
  }
}

/** A light or deep burn, on a part drawn from content. */
export function burn(
  ctx: SystemContext,
  p: EntityRow,
  severity: string,
  what: string,
  cause: number,
  mortal = false,
): void {
  const part = ctx.rng().pick(ctx.content.blaze.burns.parts);
  const at = { part, kind: 'burn', severity, what, where: '', place: '' };
  wound(ctx, p, at, [cause], mortal);
}

/** `q` on the way in to the one they mean to fetch; true while it takes the minute. */
export function rescuing(ctx: SystemContext, q: EntityRow, mine: EntityRow): boolean {
  const p = personOf(ctx.world, mine['who'] as number);
  if (!p) return false;
  q['doing'] = 'rescue';
  if (cheb(spotOf(q), spotOf(p)) <= 1 || (q['path'] as number[]).length) return true;
  return walkTo(ctx, q, spotOf(p));
}

/** Those who have reached the one they went in for bring them out, burned or not; those with
 * nobody left to fetch, or hurt themselves, give over. */
export function fetchOut(ctx: SystemContext): void {
  const { world, content } = ctx;
  const { burns, words } = content.blaze;
  for (const b of tableOf(world, 'bucket').filter((r) => r['role'] === 'rescue')) {
    const q = personOf(world, b['person'] as number);
    const p = personOf(world, b['who'] as number);
    const t = p && insideFire(ctx, p);
    const going = q?.['status'] === 'alive' && !isDown(world, q.id);
    if (going && t && p['status'] === 'alive') {
      if (cheb(spotOf(q), spotOf(p)) > 1) continue;
      broughtOut(ctx, p, t, q);
      Object.assign(q, spotOf(p));
      if (ctx.rng().chance(burns.rescue)) {
        const what = words['rescue']!.replace('{house}', houseIn(ctx, t)).replace(
          '{name}',
          p['name'] as string,
        );
        burn(ctx, q, burns.light, what, t['line'] as number);
      }
    }
    removeEntity(world, 'bucket', b.id);
    if (q?.['doing'] === 'rescue') Object.assign(q, { doing: '', path: [] });
  }
}

/** The roof of `t` falls in: a child or anyone on their feet is out; one lying there is burned. */
export function roofFalls(ctx: SystemContext, t: EntityRow): void {
  const { world, content } = ctx;
  const { burns, words } = content.blaze;
  for (const p of alive(world)) {
    if (p['z'] !== 0 || !inRect(rectOf(t), p['x'] as number, p['y'] as number)) continue;
    const child = !grown(world, content, p);
    if (child || !isDown(world, p.id)) {
      broughtOut(ctx, p, t, child ? nearGrown(ctx, p) : undefined);
      continue;
    }
    const what = words['caught']!.replace('{house}', houseIn(ctx, t));
    burn(ctx, p, burns.deep, what, t['line'] as number, ctx.rng().chance(burns.caught));
    layOut(ctx, p, t, t['line'] as number);
  }
}
