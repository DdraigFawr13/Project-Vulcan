// What the dark system reads as it happens (6E Slice 1, V-250 q4, V-253): the new ledger lines
// (takes nobody caught, for the `unseen` test; a stage's `event` feed; a light-fingered holder
// caught, which ends the path when a sentence follows and steps them back when none does; any
// theft or brawl keeps the valley from being quiet), signs seen, the valley coming to know, and
// a winter night's walk home from the tavern.
import { clockAt, TICKS_PER_DAY, today, type EntityRow, type SimEvent } from '../core/index.ts';
import { houseAt, mainOf } from '../build/index.ts';
import { tally } from '../calling/index.ts';
import { alive, darkActs, far, pathOf, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { die, homeHouse } from '../health/index.ts';
import { inTavern, tavernName } from '../inn/index.ts';
import { isDark } from '../lamp/index.ts';
import { isWinter } from '../law/index.ts';
import { addMemory, seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath, stepBack } from './end.ts';
import { watchBlood } from './blood.ts';
import { watchCure } from './cure.ts';
import { hear } from './hear.ts';
import { foretold } from './prophet.ts';
import { misfortune } from './zealot.ts';
import { defOf, openPaths } from './tables.ts';

/** Lines that keep the valley from being quiet (V-251 q6: a crime or a dark line). */
const STIR = new Set(['defy.took', 'defy.hidTithe', 'defy.brawled', 'tavern.brawled']);

/** A light-fingered holder caught taking: to be heard at the moot, they wait (6E Slice 2);
 * sentenced, the path ends; let off, a stage back. */
function caught(ctx: SystemContext, e: SimEvent, fresh: readonly SimEvent[]): void {
  const row = pathOf(ctx.world, e.actors[0] ?? 0);
  if (!row || !defOf(ctx.content, row).ends?.['caught']) return;
  const sentence = fresh.find((x) => x.type === 'defy.punished' && x.causes.includes(e.id));
  if (sentence) endPath(ctx, row, 'caught', sentence.id, String(sentence.data['sentence']));
  else if (!e.data['heard']) stepBack(ctx, row, ctx.content.callings.dark.letOff, e.id);
}

/** A light-fingered holder heard at the moot: sentenced for a take, the path ends; nobody
 * willing to carry it out, a stage back. */
function heard(ctx: SystemContext, e: SimEvent): void {
  const row = pathOf(ctx.world, e.actors[0] ?? 0);
  if (!row || !defOf(ctx.content, row).ends?.['caught']) return;
  if (e.type === 'defy.punished' && e.data['took'])
    endPath(ctx, row, 'caught', e.id, String(e.data['sentence']));
  else if (e.type === 'defy.unpunished' && e.data['took'])
    stepBack(ctx, row, ctx.content.callings.dark.letOff, e.id);
}

/** A take caught, or a hearing at the moot. */
function judged(ctx: SystemContext, e: SimEvent, fresh: readonly SimEvent[]): void {
  if (e.type === 'defy.caught' && e.data['act'] === 'took') caught(ctx, e, fresh);
  else if ((e.type === 'defy.punished' && e.data['heard']) || e.type === 'defy.unpunished')
    heard(ctx, e);
}

/** Each hour's new lines. */
export function watchLines(ctx: SystemContext, fresh: readonly SimEvent[]): void {
  const { world, content, state } = ctx;
  tally(content, state, fresh);
  const caughtFor = new Set(
    fresh
      .filter((e) => e.type === 'defy.caught' && e.data['act'] === 'took')
      .map((e) => e.causes[0]),
  );
  for (const e of fresh) {
    if (STIR.has(e.type)) state['quiet'] = e.tick;
    hear(ctx, e);
    misfortune(ctx, e);
    foretold(ctx, e);
    watchCure(ctx, e);
    watchBlood(ctx, e);
    if (e.type === 'defy.took' && !caughtFor.has(e.id)) {
      const k = `unseen#${e.actors[0]}`;
      state[k] = (state[k] ?? 0) + 1;
      state[`${k}!`] = e.id;
    }
    judged(ctx, e, fresh);
    for (const row of openPaths(world)) {
      const feed = defOf(content, row).stages[row['stage'] as number]?.feed;
      if (!feed?.event || feed.event !== e.type || caughtFor.has(e.id)) continue;
      if (e.actors[feed.actor ?? 0] === row['person'])
        Object.assign(row, { fed: e.tick, feedLine: e.id });
    }
  }
}

/** Whether `p` is where a stage's sign shows. */
function showing(ctx: SystemContext, p: EntityRow, where: string): boolean {
  const { world, content } = ctx;
  if (p['doing'] === 'sleep') return false;
  if (where === 'tavern') return inTavern(world, p);
  if (where !== 'home') return true;
  const h = houseAt(world, p['x'] as number, p['y'] as number);
  const home = homeHouse(world, content, p);
  return !!h && !!home && p['z'] === 0 && mainOf(world, h).id === home;
}

/** Each hour: a sign showing where someone awake sees it, once in `dark.seen` days a path. */
export function signs(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const row of openPaths(world)) {
    const def = defOf(content, row);
    const seen = def.stages[row['stage'] as number]?.seen;
    const p = personOf(world, row['person'])!;
    const due = world.tick - (row['seen'] as number) >= content.callings.dark.seen * TICKS_PER_DAY;
    // A sign seen anywhere shows only in the hours after the act that feeds it (a take, a tale).
    const feed = def.stages[row['stage'] as number]?.feed;
    const acting = !feed?.event || world.tick - (row['fed'] as number) < TICKS_PER_DAY / 12;
    if (seen?.where === 'any' && !acting) continue;
    if (!seen || !due || p['status'] !== 'alive' || !showing(ctx, p, seen.where)) continue;
    // One grown-up sees it, the nearest: the rest hear of it only by the telling.
    const saw = seenBy(world, content, p)
      .filter((q) => grown(world, content, q))
      .sort((a, b) => far(p, a) - far(p, b) || a.id - b.id)
      .slice(0, 1);
    if (!saw.length) continue;
    ctx.emit('dark.sign', {
      causes: [row['line'] as number],
      actors: [p.id, ...saw.map((q) => q.id)],
      data: {
        ...{ name: p['name'] as string, path: def.id, seen: seen.text },
        names: saw.map((q) => q['name'] as string).join(', '),
      },
    });
    row['seen'] = world.tick;
  }
}

/** Daily: a secret path the valley now knows, once `dark.known` per cent of the other grown-ups
 * hold a tale of one of its signs: a line, the shame of it, and trust lost (colony `trustOf`). */
export function knowing(ctx: SystemContext): void {
  const { world, content } = ctx;
  const d = content.callings.dark;
  for (const row of openPaths(world)) {
    if (row['known']) continue;
    const def = defOf(content, row);
    const p = personOf(world, row['person'])!;
    const tale = `${def.id}-seen`;
    // A sign's tale, or the strange one's saying about them (6E Slice 4).
    const stories = new Set(
      tableOf(world, 'story')
        .filter((s) => (s['tale'] === tale || s['tale'] === 'uncanny') && s['about'] === p.id)
        .map((s) => s.id),
    );
    if (!stories.size) continue;
    const others = alive(world).filter((q) => q.id !== p.id && grown(world, content, q));
    const holds = others.filter((q) =>
      tableOf(world, 'tale').some(
        (t) =>
          t['person'] === q.id &&
          stories.has(t['story'] as number) &&
          (t['level'] as number) >= d.believe,
      ),
    );
    if (!holds.length || holds.length * 100 < d.known * others.length) continue;
    const sign = tableOf(world, 'story')
      .filter((s) => stories.has(s.id))
      .map((s) => s['event'] as number)
      .sort((a, b) => b - a)[0];
    const line = ctx.emit('dark.known', {
      causes: [sign ?? 0, row['line'] as number].filter((c) => c > 0),
      actors: [p.id],
      data: {
        ...{ name: p['name'] as string, path: def.id, known: def.known ?? def.name },
        ...{ n: holds.length, of: others.length },
      },
    });
    row['known'] = line;
    addMemory(ctx, p.id, d.shamed, line);
    // A path that ends in shame once known (the slanderer): the ending and its byname.
    if (def.ends?.['shamed']) endPath(ctx, row, 'shamed', line, 'the valley knows');
  }
}

/** Awake, out of doors and not still at the tavern: on the road home. */
function onTheRoad(ctx: SystemContext, p: EntityRow): boolean {
  const { world } = ctx;
  const out = !houseAt(world, p['x'] as number, p['y'] as number) && p['z'] === 0;
  return out && p['doing'] !== 'sleep' && !inTavern(world, p);
}

/** Each hour at the dark of a winter night: a holder whose stage has `snow`, who drank tonight
 * and is walking home, may be found in the snow (the `paths` stream). */
export function snow(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (!isWinter(world, content) || !isDark(content, world.tick)) return;
  if (clockAt(world.tick, content.calendar).hour !== content.callings.dark.snowHour) return;
  for (const row of openPaths(world)) {
    const p = personOf(world, row['person'])!;
    const per = darkActs(world, content, p.id).snow ?? 0;
    const night = tableOf(world, 'night').find((n) => n['person'] === p.id);
    if (!per || p['status'] !== 'alive' || !night || night['day'] !== today(world)) continue;
    if (!onTheRoad(ctx, p)) continue;
    if (!((night['cups'] as number) > 0) || ctx.rng().int(100) >= per) continue;
    const words = defOf(content, row).ends?.['snow']?.text ?? 'was found in the snow';
    const cause = `${words[0]!.toUpperCase()}${words.slice(1)} on the road from ${tavernName(world)}.`;
    die(ctx, p, cause, [row['line'] as number, night['line'] as number]);
    Object.assign(row, { ended: world.tick, end: 'snow' });
  }
}
