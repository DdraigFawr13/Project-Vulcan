// Who answers a fire (V-383 q3). Whoever sees it first raises the cry; grown-ups in earshot who
// are not of a timid nature choose to carry water, and on the bell every able grown-up comes,
// save the guard at the post. They stand in a line from the nearest water to the fire: the
// buckets a minute are the people in it over the way. Nobody is ordered (V-041), and no child
// joins. `fireRung` is one person's minute of it, in their own round (care `danger`).
import { cheb, type EntityRow } from '../core/index.ts';
import { addEntity, alive, personOf, removeEntity, tableOf } from '../entity/index.ts';
import { greenOf, gapOf, openNear, rectOf } from '../build/index.ts';
import { spotOf, stepAlong, walkTo } from '../band/index.ts';
import { grown } from '../family/index.ts';
import { isDown, stopFor } from '../health/index.ts';
import { guardOn } from '../defence/index.ts';
import { inBout, isNight, robbersIn, traitsIn, upAndAbout } from '../herding/index.ts';
import { canReach } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { childrenOut, getOut, insideFire, rescuing, seekRescue } from './rescue.ts';
import { blazeNow, bucketOf, burningNow } from './tables.ts';

/** Work that goes on through a fire: the hurt are carried, bound and fed. */
const CARE = ['carry', 'bind', 'feed'];

/** Tiles from `p` to the nearest thing on fire. */
export const fromFire = (ctx: SystemContext, p: EntityRow): number =>
  Math.min(
    ...burningNow(ctx.world).map((t) =>
      gapOf({ x: p['x'] as number, y: p['y'] as number, w: 1, h: 1 }, rectOf(t)),
    ),
  );

/** Whether `p` sees the fire now: from farther by night. */
const sees = (ctx: SystemContext, p: EntityRow): boolean =>
  fromFire(ctx, p) <= (isNight(ctx) ? ctx.content.blaze.see.night : ctx.content.blaze.see.day);

/** Whether grown-up `p` is free to answer at all. */
const able = (ctx: SystemContext, p: EntityRow): boolean =>
  p['status'] === 'alive' &&
  p['z'] === 0 &&
  grown(ctx.world, ctx.content, p) &&
  !isDown(ctx.world, p.id) &&
  !CARE.includes(p['job'] as string) &&
  !bucketOf(ctx.world, p.id) &&
  !inBout(ctx.world, p.id) &&
  guardOn(ctx)?.p.id !== p.id;

/** Smoke wakes those sleeping close by. */
function smoke(ctx: SystemContext): void {
  for (const p of alive(ctx.world))
    if (p['doing'] === 'sleep' && p['z'] === 0 && !isDown(ctx.world, p.id))
      if (fromFire(ctx, p) <= ctx.content.blaze.see.smoke) p['doing'] = '';
}

/** The part of the way from water to fire the `n`th to come stands at: the ends first, then the
 * middle, then the middles of what is left. */
function partOf(n: number): number {
  if (n < 2) return n;
  let [part, step] = [0, 0.5];
  for (let k = n - 1; k > 0; k = Math.floor(k / 2), step /= 2) if (k % 2) part += step;
  return part;
}

/** `p` joins the water line at the next place in it. */
function join(ctx: SystemContext, blaze: EntityRow, p: EntityRow): void {
  const { world } = ctx;
  if ((blaze['wx'] as number) < 0) return;
  const n = tableOf(world, 'bucket').filter((b) => b['role'] === 'line').length;
  const fire = burningNow(world)[0]!;
  const r = rectOf(fire);
  const [wx, wy] = [blaze['wx'] as number, blaze['wy'] as number];
  // The end of the line is the side of the fire nearest the water.
  const fx = Math.max(r.x - 2, Math.min(r.x + r.w + 1, wx));
  const fy = Math.max(r.y - 2, Math.min(r.y + r.h + 1, wy));
  const part = partOf(n);
  const at = { x: Math.round(wx + (fx - wx) * part), y: Math.round(wy + (fy - wy) * part) };
  const taken = (x: number, y: number) =>
    tableOf(world, 'bucket').some((b) => b['x'] === x && b['y'] === y);
  const spot = openNear(ctx, at, 4, greenOf(world), (x, y) => !taken(x, y));
  // One cut off from the line by water stays at what they do.
  if (!spot || !canReach(ctx.content, world.map, spotOf(p), spot)) return;
  addEntity(world, 'bucket', {
    ...{ blaze: blaze.id, person: p.id, role: 'line', x: spot.x, y: spot.y, who: 0 },
  });
  stopFor(ctx, p, false);
  Object.assign(p, { path: [], doing: 'bucket' });
  const fought = blaze['fought'] as number[];
  if (!fought.includes(p.id)) blaze['fought'] = [...fought, p.id];
}

/** The cry: the first awake grown-up who sees the fire calls out, and those in earshot come. */
function cryOut(ctx: SystemContext, blaze: EntityRow): void {
  const { world, content } = ctx;
  const seer = alive(world).find(
    (p) => upAndAbout(ctx, p) && grown(world, content, p) && sees(ctx, p),
  );
  if (!seer) return;
  blaze['cry'] = ctx.emit('blaze.cry', {
    causes: [blaze['line'] as number],
    actors: [seer.id],
    data: { name: seer['name'] as string },
  });
  for (const p of alive(world))
    if (cheb(spotOf(p), spotOf(seer)) <= content.wild.folk.cry.earshot) come(ctx, blaze, p);
}

/** Who answers this minute: children are out first, seen or not; then the cry; all who see the
 * fire and are not timid come, and on the bell, cry or none, everyone able. */
export function answerFire(ctx: SystemContext, blaze: EntityRow): void {
  const { world } = ctx;
  smoke(ctx);
  childrenOut(ctx);
  if (!blaze['cry']) cryOut(ctx, blaze);
  // A raid in the town comes first (P8 Slice 5).
  if (robbersIn(world)) return;
  for (const p of alive(world)) {
    if (blaze['bell']) {
      if (p['doing'] === 'sleep' && able(ctx, p)) p['doing'] = '';
      if (able(ctx, p)) join(ctx, blaze, p);
    } else if (upAndAbout(ctx, p) && sees(ctx, p)) come(ctx, blaze, p);
  }
  seekRescue(ctx, blaze);
}

/** `p` heard the cry, and joins unless timid or not free. */
function come(ctx: SystemContext, blaze: EntityRow, p: EntityRow): void {
  if (p['doing'] === 'sleep' && able(ctx, p)) p['doing'] = '';
  if (able(ctx, p) && !traitsIn(ctx, p, ctx.content.wild.folk.timid).length) join(ctx, blaze, p);
}

/** The bell rung for the fire: a second place caught (`what`), or the player's own ring. */
export function fireBell(ctx: SystemContext, blaze: EntityRow, why: string, cause: number): void {
  if (blaze['bell']) return;
  blaze['bell'] = ctx.emit('blaze.bell', { causes: [cause], data: { why } });
}

/** The player's bell rung with no foe about while a fire burns is a fire bell. */
export function hearBell(ctx: SystemContext, blaze: EntityRow): void {
  const bell = ctx.world.systems['defence'];
  const ring = bell?.['ring'] ?? 0;
  if (!ring || bell?.['seenAt'] || blaze['ring'] === ring) return;
  blaze['ring'] = ring;
  fireBell(ctx, blaze, ctx.content.blaze.words['asked']!, ring);
}

/** Buckets a minute reaching the fire now, in hundredths. */
export function flowNow(ctx: SystemContext, blaze: EntityRow): number {
  const { people: per, near } = ctx.content.blaze.line;
  const there = tableOf(ctx.world, 'bucket').filter((b) => {
    const p = b['role'] === 'line' && personOf(ctx.world, b['person'] as number);
    return (
      p &&
      p['doing'] === 'bucket' &&
      cheb(spotOf(p), { x: b['x'] as number, y: b['y'] as number, z: 0 }) <= 1
    );
  }).length;
  const r = rectOf(burningNow(ctx.world)[0]!);
  const way = gapOf({ x: blaze['wx'] as number, y: blaze['wy'] as number, w: 1, h: 1 }, r);
  return Math.round((100 * there * per) / Math.max(near, way));
}

/** Everyone in the line goes back to their day. */
export function standDown(ctx: SystemContext): void {
  for (const b of [...tableOf(ctx.world, 'bucket')]) {
    const p = personOf(ctx.world, b['person'] as number);
    if (p?.['doing'] === 'bucket') Object.assign(p, { doing: '', path: [] });
    removeEntity(ctx.world, 'bucket', b.id);
  }
}

/** One person's minute of a fire: out of a burning house first, then their place in the line or
 * the way in to someone. They run: a second minute's steps in one. True when it took the minute. */
export function fireRung(ctx: SystemContext, p: EntityRow): boolean {
  if (!blazeNow(ctx.world) || !fireMinute(ctx, p)) return false;
  if ((p['path'] as number[]).length) stepAlong(ctx, p);
  return true;
}

function fireMinute(ctx: SystemContext, p: EntityRow): boolean {
  const mine = bucketOf(ctx.world, p.id);
  if (mine?.['role'] === 'rescue') return rescuing(ctx, p, mine);
  if (insideFire(ctx, p)) return getOut(ctx, p);
  if (!mine) return false;
  // Called from the line to the hurt, or raiders came: that comes first.
  const care = CARE.includes(p['job'] as string);
  if (care || robbersIn(ctx.world)) {
    removeEntity(ctx.world, 'bucket', mine.id);
    if (!care) p['doing'] = '';
    return false;
  }
  p['doing'] = 'bucket';
  const to = { x: mine['x'] as number, y: mine['y'] as number, z: 0 };
  if (cheb(spotOf(p), to) <= 1) p['path'] = [];
  else if (!(p['path'] as number[]).length && !walkTo(ctx, p, to))
    removeEntity(ctx.world, 'bucket', mine.id);
  return true;
}
