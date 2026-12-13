// Pastimes at home (6U Slice 2, V-273 q3, q7): whittling, mending and practice, done by their
// own bed or bedroll (where they stand if they have none), so after dark and in winter too.
// Whittling `carving.minutes` makes a carving from one log of the store: a gift to a friend or
// child of theirs first (a line and the `gift` memory), else laid by them for the store and the
// next cart (market `loose`). A carving now and then nicks a hand (a light cut).
import type { EntityRow } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import { bedOwnedBy } from '../build/index.ts';
import { ageOf } from '../family/index.ts';
import { family } from './kin.ts';
import { fromStore, haveOf, itemsOf, lifeOf, wantOf, wornOf } from '../goods/index.ts';
import { wound } from '../health/index.ts';
import { addMemory, heldMemoriesOf } from '../needs/index.ts';
import { practiceOf } from '../self/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { layAround, practise, spotOf, walkTo } from '../band/index.ts';
import { skillFor } from './pick.ts';
import { spareTally } from './spare.ts';

/** Their own bed, else their laid bedroll; none when they have neither. */
function homeSpot(ctx: SystemContext, p: EntityRow) {
  const bed =
    bedOwnedBy(ctx.world, p.id) ??
    itemsOf(ctx.world).find((i) => i['owner'] === p.id && i['state'] === 'laid');
  return bed && spotOf(bed);
}

/** Goes home for a pastime there (true even with no home: it is done where they stand). */
function goHome(ctx: SystemContext, p: EntityRow): boolean {
  const home = homeSpot(ctx, p);
  const here = spotOf(p);
  if (!home || (home.x === here.x && home.y === here.y && home.z === here.z)) return true;
  return walkTo(ctx, p, home) || true;
}

/** A log the store can spare: more than its Stock row wants (fires and builds come first). */
const spare = ({ world, content }: SystemContext, wood: string): boolean =>
  haveOf(world, content, wood) > Math.max(0, wantOf(world, content, wood));

/** Whittling wants a log the store can spare. */
export function startWhittle(ctx: SystemContext, p: EntityRow): boolean {
  const def = ctx.content.pastimes.carving;
  return spare(ctx, def.wood) && goHome(ctx, p);
}

/** A minute whittling; a carving at `carving.minutes`. False when there is no log left. */
export function whittling(ctx: SystemContext, p: EntityRow, line: number): boolean {
  if ((p['path'] as number[]).length) return true;
  const def = ctx.content.pastimes.carving;
  practise(ctx, p, skillFor(ctx, 'whittle'), line);
  p['carved'] = ((p['carved'] as number) ?? 0) + 1;
  if ((p['carved'] as number) < def.minutes) return true;
  if (!spare(ctx, def.wood) || fromStore(ctx.world, def.wood, 1) < 1) return false;
  p['carved'] = 0;
  spareTally(ctx, p, 'whittle', 'got');
  carve(ctx, p, line);
  return true;
}

/** A carving made: given, else laid for the store; now and then a nicked hand. */
function carve(ctx: SystemContext, p: EntityRow, line: number): void {
  const def = ctx.content.pastimes.carving;
  const rng = ctx.rng();
  const to = giftFor(ctx, p);
  if (to) {
    const given = ctx.emit('pastime.gift', {
      causes: [line],
      actors: [p.id, to.id],
      data: { name: p['name'] as string, thing: rng.pick(def.things), to: to['name'] as string },
    });
    addMemory(ctx, to.id, def.gift, given, p.id);
    spareTally(ctx, p, 'whittle', 'gave');
  } else layAround(ctx, def.item, 1, spotOf(p), line);
  if (rng.int(100) < ctx.content.pastimes.mishap.nick) nick(ctx, p, line);
}

/** A friend or child of theirs with no fresh gift from them yet. */
function giftFor(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const gift = ctx.content.pastimes.carving.gift;
  for (const id of family(ctx.world, p)) {
    const q = personOf(ctx.world, id);
    if (!q || q['status'] !== 'alive') continue;
    if (ageOf(ctx.world, ctx.content, q) < ctx.content.pastimes.child.tagAge) continue;
    const has = heldMemoriesOf(ctx.world, id).some(
      (m) => m['memory'] === gift && m['about'] === p.id,
    );
    if (!has) return q;
  }
  return undefined;
}

/** A whittler's slip: a light cut to a hand's arm. */
function nick(ctx: SystemContext, p: EntityRow, line: number): void {
  const part = ctx.rng().pick(['left-arm', 'right-arm']);
  const what = 'nicked {their} hand whittling';
  wound(
    ctx,
    p,
    { part, kind: 'cut', severity: 'light', what, where: 'home', place: 'at' },
    [line],
    false,
  );
}

/** Mending wants a garment on them worn under `mend.below` per cent of its life when new. */
export function startMend(ctx: SystemContext, p: EntityRow): boolean {
  const below = ctx.content.pastimes.mend.below;
  const life = (i: EntityRow) => lifeOf(ctx.content, i['kind'] as string, i['quality'] as string);
  const due = wornOf(ctx.world, p.id).some((i) => (i['wear'] as number) * 100 < life(i) * below);
  return due && goHome(ctx, p);
}

/** What `p` wears below its life when new. */
const worn = (ctx: SystemContext, p: EntityRow): EntityRow[] =>
  wornOf(ctx.world, p.id).filter(
    (i) => (i['wear'] as number) < lifeOf(ctx.content, i['kind'] as string, i['quality'] as string),
  );

/** An hour of mending: each worn garment gains tales.json `evening.mend` hours, as by a fire. */
export function mending(ctx: SystemContext, p: EntityRow): boolean {
  if ((p['path'] as number[]).length) return true;
  const left = worn(ctx, p);
  if (!left.length) return false;
  if (ctx.world.tick % 60 !== 0) return true;
  for (const item of left) {
    const full = lifeOf(ctx.content, item['kind'] as string, item['quality'] as string);
    item['wear'] = Math.min(full, (item['wear'] as number) + ctx.content.tales.evening.mend);
  }
  return true;
}

/** Practice wants an unfinished ambition; done where they stand. */
export const startPractice = (ctx: SystemContext, p: EntityRow): boolean =>
  !!practiceOf(ctx.world, ctx.content, p.id);

/** A minute's practice: a step of the ambition's skill one minute in `ambition.every`, as any
 * free minute gives (P6.4). */
export function practising(ctx: SystemContext, p: EntityRow): boolean {
  const goal = practiceOf(ctx.world, ctx.content, p.id);
  if (!goal) return false;
  if ((ctx.world.tick + p.id) % ctx.content.self.ambition.every === 0)
    practise(ctx, p, goal.skill, goal.line);
  return true;
}
