// The acts past refusing (P6.7, V-160). Taking: someone at the `take` step (or, 6A review P2,
// someone who went hungry and believes the valley cannot feed them, in hard times) who eats from
// the store pockets `take.count` more of it, at most once in `take.every` days, for later (a held
// stash, state `hid`; people `defy.ts`). Brawling: someone at the `brawl` step, at a meal, at
// leisure or at work, comes to blows with the one their memory is about (who took a full plate),
// else the nearest keeper of the law, within `brawl.reach`, at
// most once in `brawl.every` days: both take a light wound (`deep` per cent a deep one). Anyone
// awake who sees it (needs `seenBy`) catches them, to be heard at the moot (hear.ts).
import { list, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import {
  addEntity,
  awake,
  darkActs,
  far,
  pathOf,
  ofPerson,
  moveItem,
  entityOf,
} from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { barnOf, fromBarn, inStore, layItem, takeFrom } from '../goods/index.ts';
import { wound } from '../health/index.ts';
import { lawlessFold } from '../log/index.ts';
import { addMemory, memoriesOf, seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { hurtOf, settleBlows } from './blows.ts';
import { charge, willBeHeard } from './hear.ts';
import { atLeast, defyOf, leavingOf } from './tables.ts';
import { citesOf, grievanceOf, hungerWhy, reasonsOf, whyWords, type Why } from './why.ts';

/** `p` is caught at `act` by `saw`, who remember it: the line, then a charge waiting for the
 * moot (hear.ts, 6E Slice 2) when the Punishment law punishes. */
export function caught(
  ctx: SystemContext,
  p: EntityRow,
  act: string,
  saw: EntityRow[],
  line: number,
  more: { victim?: number; count?: number } = {},
) {
  const d = ctx.content.defy;
  const heard = willBeHeard(ctx, p) ? ', to be heard at the next moot' : '';
  const at = ctx.emit('defy.caught', {
    causes: [line],
    actors: [p.id, ...saw.map((q) => q.id)],
    data: {
      ...{ names: list(saw.map((q) => q['name'] as string)), name: p['name'] as string },
      ...{ did: d.hear.did[act] ?? 'brawling', act, heard, fold: lawlessFold(ctx.world) },
    },
  });
  const memory = act === 'brawled' ? d.memories['sawBrawl']! : d.memories['sawTheft']!;
  for (const q of saw) addMemory(ctx, q.id, memory, at, p.id);
  charge(ctx, p, act, { caught: at, deed: line }, saw, more);
}

const due = (ctx: SystemContext, last: number, days: number): boolean =>
  last < 0 || ctx.world.tick - last >= days * TICKS_PER_DAY;

/** A stack still lying in a store, of food that is not of last resort (seed). */
const storeFood = (ctx: SystemContext, food: EntityRow): boolean =>
  (food['count'] as number) > 0 &&
  !food['holder'] &&
  !ctx.content.life.lastResort.includes(food['kind'] as string) &&
  inStore(ctx.world, food['x'] as number, food['y'] as number, food['z'] as number);

/** The answer, memory and belief behind `p` taking now: their grievance at the `take` step, else
 * hunger with no law behind it (`hungerWhy`). */
export function takeWhy(
  ctx: SystemContext,
  p: EntityRow,
  law?: string,
): { cites: number[]; why: Why } | undefined {
  const { world, content } = ctx;
  let g = atLeast(world, content, p.id, 'take') ? grievanceOf(world, content, p.id) : undefined;
  // From the tithe barn (6C Slice 2): only a grievance against the Lord law, else hunger.
  if (law && g?.law !== law) g = undefined;
  let why = g ? reasonsOf(world, content, p.id, g.setting) : {};
  // A grievance without its memory and belief still leaves hunger as a reason.
  if (!why.mem || !why.belief) {
    g = undefined;
    why = hungerWhy(world, content, p.id);
  }
  // No act without the memory and the belief behind it, at the moment of the act too.
  if (!why.mem || !why.belief) return undefined;
  const cites = g
    ? citesOf(g, why)
    : [...new Set([why.mem['line'] as number, why.belief['line'] as number])].filter((l) => l > 0);
  return { cites, why };
}

/** How many times slower `p` takes: a fresh dread of the gibbet (6E Slice 7, V-327 q3, the
 * gibbet kind's `feel` memory), or of the dead walking (P7 Slice 8, callings.json
 * `dark.dead.dread`), slows them `marks.gibbet.slow` times while it lasts. */
function dreads(ctx: SystemContext, p: EntityRow): number {
  const m = ctx.content.tales.marks;
  const feel = [m.kinds['gibbet']?.feel, ctx.content.callings.dark.dead.dread];
  return memoriesOf(ctx.world, p.id).some((r) => feel.includes(r['memory'] as string))
    ? m.gibbet.slow
    : 1;
}

/** Why `p` takes now, and how many: the law or hunger (`takeWhy`) at defy.json `take`, else a
 * light-fingered path's stage (6E, engine entity `dark.ts`) at its own `take`, fed or not. */
function takeFor(ctx: SystemContext, p: EntityRow, took: number) {
  const t = ctx.content.defy.take;
  const slow = dreads(ctx, p);
  const reason = due(ctx, took, t.every * slow) ? takeWhy(ctx, p) : undefined;
  if (reason)
    return {
      cites: reason.cites,
      words: whyWords(ctx.world, ctx.content, reason.why),
      count: t.count,
    };
  const path = darkActs(ctx.world, ctx.content, p.id).take;
  const row = pathOf(ctx.world, p.id);
  if (!path || !row || !due(ctx, took, path.every * slow)) return undefined;
  // The miser (6E Slice 2) puts it by in a hoard, never eaten.
  const words = path.keep ? 'to put by' : 'not from hunger';
  return { cites: [row['line'] as number], words, count: path.count, keep: !!path.keep };
}

/** After `p` eats from `food`: at the `take` step, or starving in hard times, or light-fingered,
 * they pocket more of it from the store. */
export function pilfer(ctx: SystemContext, p: EntityRow, food: EntityRow): void {
  const { world, content } = ctx;
  const row = defyOf(world, p.id);
  if (!row || !storeFood(ctx, food)) return;
  const reason = takeFor(ctx, p, row['took'] as number);
  if (!reason) return;
  const kind = food['kind'] as string;
  const n = takeFrom(world, food, reason.count);
  if (!n) return;
  const spot = { x: p['x'] as number, y: p['y'] as number, z: p['z'] as number };
  const line = ctx.emit('defy.took', {
    causes: reason.cites,
    actors: [p.id],
    data: {
      name: p['name'] as string,
      count: n,
      food: (content.items.find((d) => d.id === kind)?.name ?? kind).toLowerCase(),
      why: reason.words,
    },
  });
  const stash = layItem(
    world,
    { kind, count: n, ...spot, made: line },
    { owner: p.id, state: 'keep' in reason && reason.keep ? 'hoard' : 'hid' },
  );
  const item = entityOf(world, 'item', stash);
  if (item) moveItem(item, { holder: p.id });
  row['took'] = world.tick;
  const saw = seenBy(ctx.world, ctx.content, p);
  if (saw.length) caught(ctx, p, 'took', saw, line, { count: n });
}

/** Food in the tithe barn, the kind there is most of first (6C Slice 2). */
function barnFood(ctx: SystemContext): string[] {
  const eat = ctx.content.life.eat;
  return barnOf(ctx.world)
    .filter((b) => (eat[b.kind] ?? 0) > 0)
    .sort((a, b) => b.count - a.count || (a.kind < b.kind ? -1 : 1))
    .map((b) => b.kind);
}

/** Whether `p` would take from the tithe barn now (6C Slice 2, V-222): due a take, with food in
 * the barn, and a grievance against the Lord law at the `take` step (else hunger in hard times)
 * with its memory and belief. */
export function raidsBarn(ctx: SystemContext, p: EntityRow): boolean {
  const row = defyOf(ctx.world, p.id);
  if (!row || !due(ctx, row['took'] as number, ctx.content.defy.take.every)) return false;
  const { eat } = ctx.content.life;
  return (
    barnOf(ctx.world).some((b) => (eat[b.kind] ?? 0) > 0) &&
    !!takeWhy(ctx, p, ctx.content.lord.tithe.law)
  );
}

/** At the tithe barn: `p` takes `take.count` of its food and hides it at home (a held stash, as
 * from the store), a line citing the answer, memory and belief; seen, they are caught. */
export function hideFromBarn(ctx: SystemContext, p: EntityRow): void {
  const { world, content } = ctx;
  const row = defyOf(world, p.id);
  const reason = row && takeWhy(ctx, p, content.lord.tithe.law);
  const kind = barnFood(ctx)[0];
  if (!row || !reason || !kind) return;
  const n = fromBarn(world, kind, content.defy.take.count);
  if (!n) return;
  const line = ctx.emit('defy.hidTithe', {
    causes: reason.cites,
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, count: n, fold: lawlessFold(world) },
      food: (content.items.find((d) => d.id === kind)?.name ?? kind).toLowerCase(),
      why: whyWords(world, content, reason.why),
    },
  });
  const spot = { x: p['x'] as number, y: p['y'] as number, z: p['z'] as number };
  const stash = layItem(
    world,
    { kind, count: n, ...spot, made: line },
    { owner: p.id, state: 'hid' },
  );
  const item = entityOf(world, 'item', stash);
  if (item) moveItem(item, { holder: p.id });
  addEntity(world, 'hidden', { item: stash, person: p.id, kind, count: n, line });
  row['took'] = world.tick;
  const saw = seenBy(world, content, p);
  if (saw.length) caught(ctx, p, 'hid', saw, line, { count: n });
}

/** Each hour: those at the `brawl` step, due one and among people, come to blows. */
export function brawls(ctx: SystemContext): void {
  const { world, content } = ctx;
  const b = content.defy.brawl;
  for (const p of awake(ctx.world)) {
    const row = defyOf(world, p.id);
    if (
      !row ||
      !atLeast(world, content, p.id, 'brawl') ||
      !due(ctx, row['brawled'] as number, b.every)
    )
      continue;
    if (!b.doing.includes(p['doing'] as string) || leavingOf(world, p.id)) continue;
    if (!grown(world, content, p)) continue;
    const g = grievanceOf(world, content, p.id);
    if (!g) continue;
    const why = reasonsOf(world, content, p.id, g.setting);
    if (!why.mem || !why.belief) continue;
    // The one their memory is about (who took a full plate), else a keeper of the law, nearest.
    const keeps = (q: EntityRow) =>
      q.id === why.mem!['about'] ||
      ofPerson(world, 'answer', q.id).some((a) => a['law'] === g.law && a['answer'] !== 'refuses');
    const rank = (q: EntityRow) => (q.id === why.mem!['about'] ? -1 : far(p, q));
    const other = awake(ctx.world)
      // Never a child (6E hard limit).
      .filter((q) => q.id !== p.id && far(p, q) <= b.reach && keeps(q) && grown(world, content, q))
      .sort((x, y) => rank(x) - rank(y) || x.id - y.id)[0];
    if (!other) continue;
    const line = ctx.emit('defy.brawled', {
      causes: citesOf(g, why),
      actors: [p.id, other.id],
      data: {
        name: p['name'] as string,
        other: other['name'] as string,
        days: g.setting.days,
        why: whyWords(world, content, why),
        fold: lawlessFold(world),
      },
    });
    row['brawled'] = world.tick;
    const hurts = [hurtOf(ctx, b.deep), hurtOf(ctx, b.deep)] as const;
    for (const [x, y, severity] of [
      [p, other, hurts[0]],
      [other, p, hurts[1]],
    ] as const) {
      const rng = ctx.rng();
      const kind = rng.pick(b.kinds);
      const part = rng.pick(b.parts);
      const what = b.what.replace('{other}', y['name'] as string);
      if (severity !== 'none')
        wound(ctx, x, { part, kind, severity, what, where: 'green', place: 'on' }, [line], false);
      addMemory(ctx, x.id, content.defy.memories['brawled']!, line, y.id);
    }
    settleBlows(ctx, line, [p, hurts[0]], [other, hurts[1]]);
    caught(ctx, p, 'brawled', [other, ...seenBy(ctx.world, ctx.content, p, [other.id])], line, {
      victim: other.id,
    });
  }
}
