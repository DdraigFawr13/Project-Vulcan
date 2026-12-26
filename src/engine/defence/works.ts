// The Defences row's works (P8 Slice 3 part 2, V-378 q5, V-385): the colony asks them, the player
// only sets how much it wants them (Build sheet, 1 to 4), and colonists choose the place (V-049).
// Hourly: once a foe has come near the town (a pack seen or at the edge) under a Militia law that
// is not None, a guard post at the town ring's edge on the side it came from; once that stands, a
// watch post on the highest ground within `watch.reach` of it, if any is `watch.rise` metres above it.
// Each is a furniture piece builders make (crafts hearth.ts), its line `build.workWanted` citing
// the sign or the post. After these, the fence and traps (fence.ts). `nextDefence` says what would come next and why, for the sheet.
import { breachLine, mouthOf, upWords } from '../below/index.ts';
import { ofKind, entityOf } from '../entity/index.ts';
import { cheb, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { spotOf } from '../band/index.ts';
import { furnitureOf, greenOf, openNear, planWork } from '../build/index.ts';
import { predatorsOf } from '../herding/index.ts';
import { settingOf } from '../law/index.ts';
import { findEvent } from '../log/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { packOf } from '../wild/index.ts';
import { MILITIA } from './militia.ts';
import { edgeTowards, noteRaid, planWall, wallWanted } from './fence.ts';
import { planRack, rackWanted } from './rack.ts';

export const GUARD_POST = 'guard-post';
export const WATCH_POST = 'watch-post';

/** The pieces of `kind` planned or built. */
export const postsOf = (world: WorldState, kind: string): readonly EntityRow[] =>
  ofKind(world, 'furniture', kind);

/** The first built piece of `kind`, if any. */
export const builtPost = (world: WorldState, kind: string): EntityRow | undefined =>
  postsOf(world, kind).find((f) => f['state'] === 'built');

/** Notes the latest sign of the pack near the town (a sighting, or the pack at the edge): its
 * line, and where it was, the nearest of it to the green (else its den). */
function noteSign(ctx: SystemContext): void {
  const { world, state } = ctx;
  const pack = packOf(world);
  const sighted = (world.systems['people']?.['sighted'] ?? 0) as number;
  const visit = pack?.['shown'] ? (pack['line'] as number) : 0;
  const line = Math.max(sighted, visit);
  if (!line || line === state['sign']) return;
  const g = greenOf(world);
  const near = predatorsOf(ctx)
    .map((a) => ({ x: a['x'] as number, y: a['y'] as number }))
    .sort((a, b) => cheb(a, g) - cheb(b, g))[0];
  const at = near ?? (pack ? { x: pack['denX'] as number, y: pack['denY'] as number } : g);
  Object.assign(state, { sign: line, signX: at.x, signY: at.y, signPack: pack?.id ?? 0 });
}

/** The highest open tile within `watch.reach` of the guard post at least `watch.rise` metres above
 * it (the nearest of equals), if any: high ground over the side the pack comes from. */
function highGround(ctx: SystemContext, post: EntityRow): Spot | undefined {
  const { world, content } = ctx;
  const map = world.map;
  const g = greenOf(world);
  const c = { x: post['x'] as number, y: post['y'] as number, z: 0 };
  const w = content.fight.defence.watch;
  const base = map.elevation[c.y * map.width + c.x]!;
  let best: { s: Spot; h: number; d: number } | undefined;
  for (let y = Math.max(1, c.y - w.reach); y <= Math.min(map.height - 2, c.y + w.reach); y += 1)
    for (let x = Math.max(1, c.x - w.reach); x <= Math.min(map.width - 2, c.x + w.reach); x += 1) {
      const h = map.elevation[y * map.width + x]!;
      const d = cheb(c, { x, y, z: 0 });
      if (h - base < w.rise || (best && (h < best.h || (h === best.h && d >= best.d)))) continue;
      const at = openNear(ctx, { x, y }, 0, g);
      if (at) best = { s: at, h, d };
    }
  return best?.s;
}

/** The pack's name mid-sentence ("the grey pack of Fjorvik"), or "the pack". */
export function packName(world: WorldState, id: number): string {
  const name = entityOf(world, 'pack', id)?.['name'] as string;
  return name ? name.replace(/^The /, 'the ') : 'the pack';
}

/** Where the pack came, from its last visit's line (the edge, the midden, the fold), else the
 * edge of the town. */
export function whereOf(world: WorldState, content: EngineContent): string {
  const pack = packOf(world);
  const at = pack?.['shown'] ? findEvent(world.log, pack['line'] as number) : undefined;
  const where = at?.type === 'wild.packAtEdge' ? at.data['where'] : undefined;
  return typeof where === 'string' ? where : (content.wild.pack.where['edge'] ?? '');
}

/** The guard posts within `below.post.near` tiles of the mine's mouth, once something is known to
 * live below it. */
export function mouthPosts(world: WorldState, content: EngineContent): EntityRow[] {
  const mouth = mouthOf(world);
  const by = (f: EntityRow) => cheb(spotOf(f), mouth!) <= content.below.post.near;
  return mouth ? postsOf(world, GUARD_POST).filter(by) : [];
}

/** A guard post by the mine's mouth, once something is known to live below it (P8 Slice 7). */
function mouthWanted(world: WorldState, content: EngineContent): NextWork | undefined {
  if (!mouthOf(world) || mouthPosts(world, content).length) return undefined;
  const why = upWords(world, content, 'post.why')!;
  return { kind: 'mouth', why, where: content.below.words['post.where']! };
}

/** What the Defences row would put up next and why (none planned or in hand). */
export type NextWork =
  | { kind: 'none' | 'calm' | 'done' | 'low' }
  | { kind: 'mouth'; why: string; where: string }
  | { kind: 'post' | 'watch' | 'rack' | 'fence' | 'trap'; why: string; where: string };

/** What comes next on the Defences row, from the law, the last sign and the posts standing. */
export function nextDefence(world: WorldState, content: EngineContent): NextWork {
  const state = world.systems['defence'] ?? {};
  const d = content.fight.defence;
  if (!settingOf(world, content, MILITIA).militia) return { kind: 'none' };
  const mouth = mouthWanted(world, content);
  if (mouth) return mouth;
  const pack = packName(world, (state['signPack'] as number | undefined) ?? 0);
  // A weapon rack (part 3) waits behind a post the colony can put up now.
  const rack = rackWanted(world, content);
  const racked: NextWork | undefined = rack && { kind: 'rack', why: d.rack.why, where: rack.where };
  const wanted = wallWanted(world);
  const walls: NextWork | undefined = wanted && {
    kind: wanted,
    why: d[wanted].why,
    where: d[wanted].where,
  };
  const later = racked ?? walls;
  if (!postsOf(world, GUARD_POST).length) {
    if (!state['sign']) return later ?? { kind: 'calm' };
    const why = d.post.why.replace('{pack}', pack).replace('{where}', whereOf(world, content));
    return { kind: 'post', why, where: d.post.where.replace('{pack}', pack) };
  }
  if (postsOf(world, WATCH_POST).length) return later ?? { kind: 'done' };
  if (state['noHigh']) return later ?? { kind: 'low' };
  return { kind: 'watch', why: d.watch.why.replace('{pack}', pack), where: d.watch.where };
}

/** Hourly (defence system): notes the last sign and asks the next work, at most one at a time. */
export function planDefences(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  noteSign(ctx);
  noteRaid(ctx);
  const d = content.fight.defence;
  if (
    furnitureOf(world).some((f) => d.works.includes(f['kind'] as string) && f['state'] === 'plan')
  )
    return;
  const next = nextDefence(world, content);
  if (next.kind === 'mouth') {
    const mouth = mouthOf(world)!;
    const at = openNear(ctx, mouth, content.below.post.near - 1, greenOf(world));
    const words = { ...next, strain: d.post.strain };
    if (at) planWork(ctx, GUARD_POST, at, words, [breachLine(world)]);
  } else if (next.kind === 'post') {
    const g = greenOf(world);
    const edge = edgeTowards(world, content, state['signX'] ?? g.x, state['signY'] ?? g.y);
    const at = openNear(ctx, edge, d.post.near, g);
    if (!at) return;
    planWork(ctx, GUARD_POST, at, { ...next, strain: d.post.strain }, [state['sign'] ?? 0]);
  } else if (next.kind === 'watch') {
    const post = builtPost(world, GUARD_POST);
    const at = post && highGround(ctx, post);
    if (!post) return;
    if (!at) return void (state['noHigh'] = 1);
    const words = { ...next, strain: d.post.strain };
    planWork(ctx, WATCH_POST, at, words, [(post?.['made'] as number) ?? 0, state['sign'] ?? 0]);
  } else planOther(ctx, next);
}

/** The works sited by their own files: a rack, the fence, a trap. */
function planOther(ctx: SystemContext, next: NextWork): void {
  if (!('why' in next)) return;
  if (next.kind === 'rack') planRack(ctx, next.why);
  if (next.kind === 'fence' || next.kind === 'trap')
    planWall(ctx, next.kind, { ...next, strain: ctx.content.fight.defence.post.strain });
}
