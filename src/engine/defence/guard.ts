// The night's guard (P8 Slice 3 part 2, V-378 q3, V-385): nobody is posted. Once a guard post
// stands, the militia take the night's guard in turn: at dusk (`pack.night.from`) the one of them
// who has stood guard least (then the first) and is fit goes to the post, or to the watch post
// once one stands, and stands there until first light (`defence.guard` line); then sleeps until
// `guard.wake` o'clock. A foe within their sight of the post rings the bell in their name (the
// defence system, `guardSees`); from the watch post they see `watch.sight` times as far.
import { cheb, TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { goBeside, people, spotOf } from '../band/index.ts';
import { darkActs, entityOf } from '../entity/index.ts';
import { isDown } from '../health/index.ts';
import { isNight, upAndAbout } from '../herding/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { inMilitia } from './militia.ts';
import { builtPost, GUARD_POST, mouthPosts, WATCH_POST } from './works.ts';

const minuteOf = (world: WorldState): number => world.tick % TICKS_PER_DAY;

/** Whether it is the guard's hours: from dusk, when the pack may come, to first light. */
function guardHours(ctx: SystemContext): boolean {
  const { from, to } = ctx.content.wild.pack.night;
  const now = minuteOf(ctx.world);
  return now >= from * 60 || now < to * 60;
}

/** The night's number, one a night across midnight. */
const nightOf = (ctx: SystemContext): number =>
  Math.floor((ctx.world.tick - ctx.content.wild.pack.night.to * 60) / TICKS_PER_DAY);

/** Where the guard stands: the guard post by the mouth of a mine something may come up out of,
 * else the watch post once it stands, else the guard post. */
export function postOf({ world, content }: SystemContext): EntityRow | undefined {
  const by = mouthPosts(world, content).find((f) => f['state'] === 'built');
  return by ?? builtPost(world, WATCH_POST) ?? builtPost(world, GUARD_POST);
}

/** Who may stand guard tonight: keeping arms, awake to it, not hurt, not at a fold's watch fire,
 * not one who shies from danger (6E coward). */
function fit(ctx: SystemContext, q: EntityRow): boolean {
  const { world, content } = ctx;
  return (
    inMilitia(world, content, q) &&
    !isDown(world, q.id) &&
    q['doing'] !== 'watch' &&
    q['job'] !== 'scout' &&
    !darkActs(world, content, q.id).shy
  );
}

/** At the night's first minute: the guard, the fit one who has stood least, with a line. */
function chooseGuard(ctx: SystemContext, post: EntityRow): void {
  const { world, content, state } = ctx;
  const turns = (q: EntityRow) => state[`guards_${q.id}`] ?? 0;
  const who = people(world)
    .filter((q) => fit(ctx, q))
    .sort((a, b) => turns(a) - turns(b) || a.id - b.id)[0];
  state['guardBy'] = who?.id ?? 0;
  if (!who) return;
  state[`guards_${who.id}`] = turns(who) + 1;
  const g = content.fight.defence.guard;
  const kind = post['kind'] === WATCH_POST ? 'watch' : 'post';
  const name = content.buildings.furniture.kinds.find((k) => k.id === post['kind'])?.name ?? '';
  state['guardLine'] = ctx.emit('defence.guard', {
    causes: [post['made'] as number].filter((c) => c > 0),
    actors: [who.id],
    data: {
      ...{ name: who['name'] as string, post: name, why: g.why[kind] },
      wake: `${String(g.wake).padStart(2, '0')}:00`,
    },
  });
  Object.assign(who, { job: '', task: '', plan: 0, target: -1, work: 0, path: [] });
}

/** First light, or the guard no longer fit: off guard, to sleep until `guard.wake`. */
function endGuard(ctx: SystemContext, p: EntityRow | undefined): void {
  const { world, content, state } = ctx;
  state['guardBy'] = 0;
  if (!p) return;
  if (p['doing'] === 'guard') p['doing'] = '';
  const day = world.tick - (world.tick % TICKS_PER_DAY);
  state[`late_${p.id}`] = day + content.fight.defence.guard.wake * 60;
}

/** One minute of the night's guard for `p` (mind.ts): true while `p` stands guard. */
export function guarding(ctx: SystemContext, p: EntityRow): boolean {
  const { world, state } = ctx;
  const post = postOf(ctx);
  if (!post || !guardHours(ctx)) {
    if (state['guardBy']) endGuard(ctx, entityOf(world, 'person', state['guardBy'] as number));
    return false;
  }
  const night = nightOf(ctx);
  if (state['guardNight'] !== night) {
    state['guardNight'] = night;
    chooseGuard(ctx, post);
  }
  if (state['guardBy'] !== p.id) return false;
  if (!fit(ctx, p)) {
    endGuard(ctx, p);
    return false;
  }
  p['doing'] = 'guard';
  if ((p['path'] as number[]).length) return true;
  const at = { x: post['x'] as number, y: post['y'] as number };
  if (cheb(spotOf(p), at) <= 1 && p['z'] === 0) return true;
  if (goBeside(ctx, p, at.x, at.y)) return true;
  endGuard(ctx, p);
  return false;
}

/** The night's guard now, up and about, and how far they see: their sight by day or night,
 * `watch.sight` times that at the watch post. Wherever they are: on the way to the post, or
 * driven off it by a foe, they still ring. */
export function guardOn(
  ctx: SystemContext,
): { p: EntityRow; sight: number; line: number } | undefined {
  const { world, content } = ctx;
  const ps = world.systems['people'] ?? {};
  const post = postOf(ctx);
  const p = entityOf(world, 'person', ps['guardBy'] as number);
  if (!post || !p || !upAndAbout(ctx, p)) return undefined;
  const d = content.fight.defence;
  const eyes = isNight(ctx) ? content.wild.folk.sight.night : content.wild.folk.sight.day;
  const high = post['kind'] === WATCH_POST && cheb(spotOf(p), spotOf(post)) <= 1;
  return { p, sight: eyes * (high ? d.watch.sight : 1), line: (ps['guardLine'] as number) ?? 0 };
}
