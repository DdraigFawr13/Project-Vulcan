// Answering the bell (P8 Slice 3, V-378), each person's own round (care `danger`, after a foe in
// sight): nobody is ordered (V-041). One who keeps arms goes where the trouble was seen, else to
// the green, and waits within `defence.muster` tiles; near the foe they weigh standing as ever
// (herding courage, keeping arms counting for it). Everyone else goes in: the nearer of the safe
// place and their own home (refuge.ts). A child in danger is the first reason a grown-up near weighs
// (V-376 q5): a parent first, else the nearest, chooses to take them in, with a `defence.led` line;
// a child with nobody near goes into the nearest house. At their bedtime, hungry or thirsty, people
// see to it from wherever they are; but with a neighbour's raiders in the valley (P8 Slice 5) those who
// keep arms get up, and see to it after. What each chose is kept in the people state for the ring
// (`bell<id>`, `bellTo<id>`, `bellLed<id>`, `bellSafe<id>`), as the fight keeps its own.
import { mouthOf } from '../below/index.ts';
import { entityOf } from '../entity/index.ts';
import { cheb, clockAt, type EntityRow, keyed, type WorldState } from '../core/index.ts';
import { greenOf, houseAt, mainOf } from '../build/index.ts';
import { lineOf, people, spotOf, walkTo } from '../band/index.ts';
import { grown } from '../family/index.ts';
import { isDown, stopFor } from '../health/index.ts';
import { strikersIn, upAndAbout } from '../herding/index.ts';
import { hoursOf } from '../law/index.ts';
import { needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { inMilitia, isHunter } from './militia.ts';
import { armUp } from './rack.ts';
import { nearestHouse, refugeFor, type Shelter } from './refuge.ts';

/** The care jobs that go on through the bell. */
const CARE = ['carry', 'bind', 'feed'];
/** Those in a fight, not free to take a child in: held by a foe, running to a cry, standing. */
const BUSY = ['held', 'answer', 'stand'];

const BELL = keyed('bell');

/** The defence system's state: the ring's line (0 while silent), where the trouble was seen. */
const bellOf = (ctx: SystemContext): Readonly<Record<string, number>> =>
  ctx.world.systems['defence'] ?? {};

/** Whether it is `p`'s bedtime, or a need of theirs is below its seek line: they see to it, bell
 * or no bell (a pack can lie up by the town for days). */
function needy(ctx: SystemContext, p: EntityRow): boolean {
  const hour = clockAt(ctx.world.tick, ctx.content.calendar).hour;
  const day = hoursOf(ctx.world, ctx.content, p.id);
  if (hour >= day.sleepFrom || hour < day.workFrom) return true;
  return (['rest', 'food', 'water'] as const).some(
    (n) =>
      ((needOf(ctx.world, p.id, n)?.['value'] as number | undefined) ?? Infinity) <
      lineOf(ctx, p, n),
  );
}

/** Whether ring `ring` was answered as a fire bell (engine blaze's rows, read as data) and no foe
 * has been seen since. */
export const forFire = (world: WorldState, ring: number): boolean =>
  !world.systems['defence']?.['seenAt'] &&
  (world.entities['blaze'] ?? []).some((b) => b['ring'] === ring);

/** Forgets what `p` chose at a bell that has stood down. */
function forget(ctx: SystemContext, p: EntityRow): void {
  for (const k of ['bell', 'bellTo', 'bellLed', 'bellSafe', 'bellRack'])
    delete ctx.state[`${k}${p.id}`];
}

/** How many are already going to each house at this ring. */
function goingTo(ctx: SystemContext, ring: number): Map<number, number> {
  const out = new Map<number, number>();
  for (const q of people(ctx.world))
    if (ctx.state[`bell${q.id}`] === ring && ctx.state[`bellTo${q.id}`])
      out.set(ctx.state[`bellTo${q.id}`]!, (out.get(ctx.state[`bellTo${q.id}`]!) ?? 0) + 1);
  return out;
}

/** The grown-up who takes `child` in: awake within `carry.near`, not keeping arms, not already
 * taking a child, a parent first, else the nearest. */
function leaderOf(ctx: SystemContext, child: EntityRow, ring: number): EntityRow | undefined {
  const { world, content, state } = ctx;
  const far = (q: EntityRow) => cheb(spotOf(q), spotOf(child));
  const parent = (q: EntityRow) => (q.id === child['mother'] || q.id === child['father'] ? 0 : 1);
  return people(world)
    .filter((q) => q.id !== child.id && upAndAbout(ctx, q) && grown(world, content, q))
    .filter((q) => !inMilitia(world, content, q) && !isHunter(content, q))
    .filter((q) => far(q) <= content.fight.carry.near)
    .filter((q) => !BUSY.includes(q['doing'] as string) && !CARE.includes(q['job'] as string))
    .filter((q) => !(state[`bell${q.id}`] === ring && state[`bellLed${q.id}`]))
    .sort((a, b) => parent(a) - parent(b) || far(a) - far(b) || a.id - b.id)[0];
}

/** Where `p` goes in at this ring, chosen once: a child with a grown-up near goes with them (who is
 * then out of everything else), with nobody near into the nearest house. */
function choose(ctx: SystemContext, p: EntityRow, ring: number): number {
  const { world, content, state } = ctx;
  const safe = bellOf(ctx)['safe'] ?? 0;
  let to: Shelter | undefined;
  if (!grown(world, content, p)) {
    const by = leaderOf(ctx, p, ring);
    to = by
      ? refugeFor(world, content, p, safe, goingTo(ctx, ring))
      : nearestHouse(world, content, spotOf(p));
    if (by && to) {
      Object.assign(state, {
        [`bell${by.id}`]: ring,
        [`bellTo${by.id}`]: to.id,
        [`bellLed${by.id}`]: p.id,
        [`bellSafe${by.id}`]: safe,
      });
      stopFor(ctx, by, false);
      Object.assign(by, { path: [], doing: 'shelter' });
      ctx.emit('defence.led', {
        causes: [ring],
        actors: [by.id, p.id],
        data: { name: by['name'] as string, child: p['name'] as string },
      });
    }
  } else to = refugeFor(world, content, p, safe, goingTo(ctx, ring));
  delete state[`bellLed${p.id}`];
  Object.assign(state, {
    [`bell${p.id}`]: ring,
    [`bellTo${p.id}`]: to?.id ?? 0,
    [`bellSafe${p.id}`]: safe,
  });
  stopFor(ctx, p, false);
  p['path'] = [];
  return to?.id ?? 0;
}

/** Whether `p` stands inside the house whose main row is `id`. */
function inside(ctx: SystemContext, p: EntityRow, id: number): boolean {
  const h = houseAt(ctx.world, p['x'] as number, p['y'] as number);
  return !!h && p['z'] === 0 && mainOf(ctx.world, h).id === id;
}

/** The middle of house `id`, to walk to. */
function spotIn(ctx: SystemContext, id: number): { x: number; y: number; z: number } | undefined {
  const h = entityOf(ctx.world, 'house', id);
  if (!h) return undefined;
  return {
    x: (h['x'] as number) + Math.floor((h['w'] as number) / 2),
    y: (h['y'] as number) + Math.floor((h['h'] as number) / 2),
    z: 0,
  };
}

/** Going in: to the house chosen, then staying in. True when it took the minute. */
function goIn(ctx: SystemContext, p: EntityRow, ring: number): boolean {
  const { state } = ctx;
  // Chosen once a ring; again when the safe place is renamed or the house chosen is gone.
  const kept =
    state[`bell${p.id}`] === ring &&
    state[`bellSafe${p.id}`] === (bellOf(ctx)['safe'] ?? 0) &&
    !!spotIn(ctx, state[`bellTo${p.id}`] ?? 0);
  const id = kept ? state[`bellTo${p.id}`]! : choose(ctx, p, ring);
  // Bedtime, hunger or thirst: seen to from wherever they are; they come back after.
  if (!id || needy(ctx, p)) return false;
  if (inside(ctx, p, id)) {
    Object.assign(p, { path: [], doing: 'shelter' });
    return true;
  }
  p['doing'] = 'shelter';
  if ((p['path'] as number[]).length) return true;
  const to = spotIn(ctx, id);
  return !!to && walkTo(ctx, p, to);
}

/** Answering with arms: to where the trouble was seen, else the mouth of a mine something may come
 * up out of (P8 Slice 7), else the green, and waiting there. */
function muster(ctx: SystemContext, p: EntityRow, ring: number): boolean {
  const bell = bellOf(ctx);
  if (ctx.state[BELL(p.id)] !== ring) {
    delete ctx.state[`bellLed${p.id}`];
    Object.assign(ctx.state, { [`bell${p.id}`]: ring, [`bellTo${p.id}`]: 0 });
    stopFor(ctx, p, false);
    p['path'] = [];
  }
  // Raiders are in for hours, not days: bed and board wait for them, not for the walking dead,
  // who take nothing.
  if (!strikersIn(ctx.world).length && needy(ctx, p)) return false;
  // First the nearest weapon rack holding what they lack (rack.ts), else what they hold.
  if (armUp(ctx, p, ring)) return true;
  const seen = (bell['x'] ?? -1) >= 0;
  const to = seen
    ? { x: bell['x']!, y: bell['y']!, z: 0 }
    : (mouthOf(ctx.world) ?? greenOf(ctx.world));
  p['doing'] = 'muster';
  if (cheb(spotOf(p), to) <= ctx.content.fight.defence.muster) {
    p['path'] = [];
    return true;
  }
  if ((p['path'] as number[]).length) return true;
  return walkTo(ctx, p, to) || ((p['path'] = []), true);
}

/** With raiders in the valley, one who keeps arms gets out of bed at the bell (P8 Slice 5). */
function wake(ctx: SystemContext, p: EntityRow): void {
  if (p['doing'] !== 'sleep' || p['z'] !== 0 || !strikersIn(ctx.world).length) return;
  if (isDown(ctx.world, p.id) || !inMilitia(ctx.world, ctx.content, p)) return;
  p['doing'] = '';
}

/** The bell for `p` this minute: true when answering it took the minute. */
export function bellRung(ctx: SystemContext, p: EntityRow): boolean {
  const rung = bellOf(ctx)['ring'] ?? 0;
  // Rung for a fire with no foe about (P8 Slice 6), nobody shelters: they carry water (blaze).
  const ring = rung && forFire(ctx.world, rung) ? 0 : rung;
  if (!ring) {
    if (ctx.state[BELL(p.id)] !== undefined) {
      forget(ctx, p);
      if (p['doing'] === 'shelter' || p['doing'] === 'muster') p['doing'] = '';
    }
    return false;
  }
  wake(ctx, p);
  // Carrying or tending the hurt goes on (care.ts).
  if (!upAndAbout(ctx, p) || CARE.includes(p['job'] as string)) return false;
  if (isHunter(ctx.content, p) || inMilitia(ctx.world, ctx.content, p)) return muster(ctx, p, ring);
  return goIn(ctx, p, ring);
}
