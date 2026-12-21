// Answering the bell (P8 Slice 3, V-378), each person's own round (care `danger`, after a foe in
// sight): nobody is ordered (V-041). One who keeps arms goes where the trouble was seen, else to
// the green, and waits within `defence.muster` tiles; near the foe they weigh standing as ever
// (herding courage, keeping arms counting for it). Everyone else goes in: the nearer of the safe
// place and their own home (refuge.ts). A child in danger is the first reason a grown-up near weighs
// (V-376 q5): a parent first, else the nearest, chooses to take them in, with a `defence.led` line;
// a child with nobody near goes into the nearest house. At their bedtime, or hungry, people go on
// with their lives from wherever they are. What each chose is kept in the people state for the
// ring (`bell<id>`, `bellTo<id>`, `bellLed<id>`), as the fight keeps its own.
import { cheb, type EntityRow } from '../core/index.ts';
import { greenOf, houseAt, mainOf } from '../build/index.ts';
import { lineOf, people, spotOf, walkTo } from '../band/index.ts';
import { grown } from '../family/index.ts';
import { stopFor } from '../health/index.ts';
import { upAndAbout } from '../herding/index.ts';
import { needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { inMilitia } from './militia.ts';
import { nearestHouse, refugeFor, type Shelter } from './refuge.ts';

/** The care jobs that go on through the bell. */
const CARE = ['carry', 'bind', 'feed'];

/** The defence system's state: the ring's line (0 while silent), where the trouble was seen. */
const bellOf = (ctx: SystemContext): Readonly<Record<string, number>> =>
  ctx.world.systems['defence'] ?? {};

/** Whether a need of `p`'s is below its seek line now: they see to it, bell or no bell. */
function needy(ctx: SystemContext, p: EntityRow): boolean {
  return (['rest', 'food'] as const).some(
    (n) =>
      ((needOf(ctx.world, p.id, n)?.['value'] as number | undefined) ?? Infinity) <
      lineOf(ctx, p, n),
  );
}

/** Forgets what `p` chose at a bell that has stood down. */
function forget(ctx: SystemContext, p: EntityRow): void {
  for (const k of ['bell', 'bellTo', 'bellLed']) delete ctx.state[`${k}${p.id}`];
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
    .filter((q) => !inMilitia(world, content, q) && far(q) <= content.fight.carry.near)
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
  Object.assign(state, { [`bell${p.id}`]: ring, [`bellTo${p.id}`]: to?.id ?? 0 });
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
  const h = (ctx.world.entities['house'] ?? []).find((r) => r.id === id);
  if (!h) return undefined;
  return {
    x: (h['x'] as number) + Math.floor((h['w'] as number) / 2),
    y: (h['y'] as number) + Math.floor((h['h'] as number) / 2),
    z: 0,
  };
}

/** Going in: to the house chosen, then staying in. True when it took the minute. */
function goIn(ctx: SystemContext, p: EntityRow, ring: number): boolean {
  const id =
    ctx.state[`bell${p.id}`] === ring ? (ctx.state[`bellTo${p.id}`] ?? 0) : choose(ctx, p, ring);
  if (!id) return false;
  if (inside(ctx, p, id)) {
    if (needy(ctx, p)) return false;
    Object.assign(p, { path: [], doing: 'shelter' });
    return true;
  }
  p['doing'] = 'shelter';
  if ((p['path'] as number[]).length) return true;
  const to = spotIn(ctx, id);
  return !!to && walkTo(ctx, p, to);
}

/** Answering with arms: to where the trouble was seen, else the green, and waiting there. */
function muster(ctx: SystemContext, p: EntityRow, ring: number): boolean {
  const bell = bellOf(ctx);
  if (ctx.state[`bell${p.id}`] !== ring) {
    Object.assign(ctx.state, { [`bell${p.id}`]: ring, [`bellTo${p.id}`]: 0 });
    stopFor(ctx, p, false);
    p['path'] = [];
  }
  if (needy(ctx, p)) return false;
  const seen = (bell['x'] ?? -1) >= 0;
  const to = seen ? { x: bell['x']!, y: bell['y']!, z: 0 } : greenOf(ctx.world);
  p['doing'] = 'muster';
  if (cheb(spotOf(p), to) <= ctx.content.fight.defence.muster) {
    p['path'] = [];
    return true;
  }
  if ((p['path'] as number[]).length) return true;
  return walkTo(ctx, p, to) || ((p['path'] = []), true);
}

/** The bell for `p` this minute: true when answering it took the minute. */
export function bellRung(ctx: SystemContext, p: EntityRow): boolean {
  const ring = bellOf(ctx)['ring'] ?? 0;
  if (!ring) {
    if (ctx.state[`bell${p.id}`] !== undefined) {
      forget(ctx, p);
      if (p['doing'] === 'shelter' || p['doing'] === 'muster') p['doing'] = '';
    }
    return false;
  }
  // Carrying or tending the hurt goes on (care.ts); a stranger is not the valley's to call in.
  if (!upAndAbout(ctx, p) || p['stranger'] || CARE.includes(p['job'] as string)) return false;
  if (inMilitia(ctx.world, ctx.content, p)) return muster(ctx, p, ring);
  return goIn(ctx, p, ring);
}
