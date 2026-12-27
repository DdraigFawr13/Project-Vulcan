// The danger system (P8 Slice 10, V-440): last of all each minute it reads what the other systems
// left and keeps the history of dangers: a row when one begins, the lines told of it, the bell rung
// for it, how the valley stood when its foes came in, and its end. It writes no line, draws no lot
// and changes nothing else, so the ledger is the same with or without it.
import { TICKS_PER_DAY, type EntityRow, type SimEvent } from '../core/index.ts';
import { wallsOrdered } from '../below/index.ts';
import { FENCE, GUARD_POST, inMilitia, postsOf } from '../defence/index.ts';
import { bountyNow } from '../dragon/index.ts';
import { addEntity, alive, entityOf, removeEntity } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { isDown } from '../health/index.ts';
import { settingOf } from '../law/index.ts';
import { findEvent, linesAfter, renderEvent, templatesOf } from '../log/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { packOf } from '../wild/index.ts';
import { kindOf, KINDS, packName, type Kind, type Live } from './kinds.ts';
import { DANGER_TABLES, dangersNow, dangersOf, toldOf, type Stand } from './tables.ts';

/** Raiders left hurt walk home a week after, and a wound may kill days after: such lines still
 * belong to the danger. */
const LATE = 8 * TICKS_PER_DAY;
/** The lines of this many dangers past are kept; older ones keep only their row. */
const KEPT = 40;
/** A ledger line below this importance is no part of a danger's story. */
const WEIGHT = 2;
/** Lines that belong to a danger only when it caused them (a torch, a death of its wounds). */
const CAUSED = ['blaze.began', 'blaze.out', 'health.died'];

/** How the valley stands now. */
function standNow({ world, content }: SystemContext): Stand {
  const built = (kind: string) => postsOf(world, kind).filter((f) => f['state'] === 'built').length;
  const folk = alive(world).filter((p) => grown(world, content, p) && !isDown(world, p.id));
  const laws = ['militia', 'tribute', 'hearths', 'sickness', 'rations', 'work-hours', 'dead'];
  return {
    laws: Object.fromEntries(laws.map((l) => [l, settingOf(world, content, l).id])),
    caves: wallsOrdered(world) ? 'wall' : 'open',
    able: folk.length,
    arms: folk.filter((p) => inMilitia(world, content, p)).length,
    posts: built(GUARD_POST),
    fence: built(FENCE),
    price: !!bountyNow(world),
  };
}

/** Lines that tell of a loss: how the valley stood is not looked at again after one. */
const LOSSES = ['raid.took', 'below.fed', 'dragon.took', 'wild.attacked', 'health.died'];

function begin(ctx: SystemContext, kind: string, live: Live): EntityRow {
  const { world } = ctx;
  const id = addEntity(world, 'danger', {
    ...{ kind, of: live.of, name: live.name, at: world.tick, line: live.line },
    ...{ hot: live.hot ? 1 : 0, x: live.at?.x ?? -1, y: live.at?.y ?? -1 },
    ...{ over: 0, end: 0, bell: 0 },
    stood: JSON.stringify(standNow(ctx)),
  });
  return entityOf(world, 'danger', id)!;
}

/** Follows the dangers of `kind` that last now: a row for a new one, where the others are. */
function follow(ctx: SystemContext, kind: Kind, on: readonly EntityRow[]): Set<number> {
  const { world, content } = ctx;
  const lasting = new Set<number>();
  for (const live of kind.now(world, content)) {
    const had = on.find((r) => r['kind'] === kind.id && r['of'] === live.of);
    const d = had ?? begin(ctx, kind.id, live);
    // The day its foes come in is the day that counts: the last such, or the one that cost us.
    if (
      live.hot &&
      !d['hot'] &&
      !toldOf(world, d).some((t) => LOSSES.includes(t['type'] as string))
    )
      Object.assign(d, { stood: JSON.stringify(standNow(ctx)), bell: 0 });
    Object.assign(d, { hot: live.hot ? 1 : 0, x: live.at?.x ?? -1, y: live.at?.y ?? -1 });
    const ring = world.systems['defence']?.['ring'] ?? 0;
    if (live.hot && ring && !d['bell']) d['bell'] = ring;
    lasting.add(d.id);
  }
  return lasting;
}

/** Whether `e` was caused by a line told of `d`, itself or through the wound it cites. */
function causedBy(ctx: SystemContext, d: EntityRow, e: SimEvent): boolean {
  const told = new Set(toldOf(ctx.world, d).map((t) => t['line'] as number));
  const from = (id: number) => told.has(id);
  return e.causes.some(
    (c) => from(c) || !!findEvent(ctx.world.log, c)?.causes.some((q) => from(q)),
  );
}

/** Whether `e` tells of `d`. */
function tells(ctx: SystemContext, d: EntityRow, e: SimEvent): boolean {
  const own = d['kind'] === 'fire' && e.type.startsWith('blaze.');
  if (CAUSED.includes(e.type) && !own) return causedBy(ctx, d, e);
  // Once over, only a raid's own late lines are told of it; another may have begun since.
  if (d['over'] && d['kind'] !== 'raid') return false;
  if (d['kind'] === 'raid' && e.data['neighbour'] !== d['name']) return false;
  return kindOf(d).tells.some((t) => e.type.startsWith(t));
}

/** A wolf that falls on someone far from the town, no visit of its pack, is a danger too: begun
 * and over in that minute. */
function fallenOn(ctx: SystemContext, e: SimEvent): void {
  if (e.type !== 'wild.attacked') return;
  const pack = packOf(ctx.world);
  if (!pack || dangersNow(ctx.world).some((d) => d['kind'] === 'wolves')) return;
  begin(ctx, 'wolves', { of: pack.id, name: packName(pack), line: e.id, hot: true });
}

/** Gives the lines written since the last minute to the dangers they tell of. */
function tellAll(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const last = world.log.at(-1)?.id ?? 0;
  const fresh = linesAfter(world.log, state['seen'] ?? 0);
  if (last <= (state['seen'] ?? 0)) return;
  state['seen'] = last;
  for (const e of fresh) fallenOn(ctx, e);
  // Newest first: a raid's late lines go to the last raid of that neighbour.
  const open = dangersOf(world)
    .filter((d) => !d['over'] || world.tick - (d['over'] as number) < LATE)
    .reverse();
  if (!open.length) return;
  for (const e of fresh) {
    const def = content.events.find((t) => t.id === e.type);
    if (!def || (def.importance ?? 0) < WEIGHT) continue;
    const given = new Set<string>();
    for (const d of open) {
      if (given.has(d['kind'] as string) || !tells(ctx, d, e)) continue;
      given.add(d['kind'] as string);
      addEntity(world, 'dangerTold', {
        ...{ danger: d.id, line: e.id, tick: e.tick, type: e.type },
        text: renderEvent(e, templatesOf([def])),
        data: JSON.stringify(e.data),
      });
    }
  }
}

/** Ends `d`: the last line that says so, or it goes unrecorded when nothing came of it. */
function close(ctx: SystemContext, d: EntityRow): void {
  const { world } = ctx;
  const kind = kindOf(d);
  const told = toldOf(world, d);
  if (kind.only && !told.some((t) => t['type'] === kind.only)) return forget(ctx, d, true);
  const lastOf = (is: (type: string) => boolean) => told.findLast((t) => is(t['type'] as string));
  // A dragon magic drove off has no line but its fight's.
  const end =
    lastOf((t) => kind.ends.includes(t)) ?? lastOf((t) => t.endsWith('.fought')) ?? told.at(-1);
  Object.assign(d, { over: world.tick, hot: 0, end: end?.['line'] ?? d['line'] });
  const past = dangersOf(world).filter((r) => r['over']);
  if (past.length > KEPT) forget(ctx, past[past.length - KEPT - 1]!);
}

/** Lets go of the lines told of `d`, and of its row too when `whole`. */
function forget({ world }: SystemContext, d: EntityRow, whole = false): void {
  for (const t of toldOf(world, d)) removeEntity(world, 'dangerTold', t.id);
  if (whole) removeEntity(world, 'danger', d.id);
}

export const dangerSystem: System = {
  id: 'danger',
  every: 'minute',
  tables: DANGER_TABLES,
  emits: [],
  // The last line read.
  initialState: { seen: 0 },
  run(ctx) {
    const on = dangersNow(ctx.world);
    const lasting = new Set(KINDS.flatMap((k) => [...follow(ctx, k, on)]));
    tellAll(ctx);
    for (const d of dangersNow(ctx.world)) if (!lasting.has(d.id)) close(ctx, d);
  },
};
