// The ambitions a ledger line settles (6U Slice 5, V-282): a wedding meets "to marry" and "to see
// {child} wed", and loses "to marry" for one who hoped for either of the two (q4); a birth meets
// "to have a child"; the elder chosen meets the elder's seat or counts a loss to them; the master's
// calling taken meets the title, or loses it to the one who took it (q4); a death meets "to
// outlive" and ends "to see {child} wed" when no other child is left unwed; a burial with one
// open is the line at the graveside (q5); the lord's coming meets "to see the lord".
import { TICKS_PER_DAY, type EntityRow, type SimEvent } from '../core/index.ts';
import { personOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { countOnce } from './ambitions.ts';
import { defOf, diedWanting, endQuietly, giveUp, lose, meet } from './ends.ts';
import { nextChild } from './goals.ts';
import { openAmbition } from './tables.ts';

type Handler = (ctx: SystemContext, e: SimEvent) => void;

const STAYING = new Set(['alive', 'outlaw', 'away']);
const DEAD = new Set(['dead', 'buried']);

/** Each open ambition of `kind`, with its holder still of the valley (away or outlaw too). */
function* openOf(ctx: SystemContext, kind: string): Generator<[EntityRow, EntityRow]> {
  for (const a of ctx.world.entities['ambition'] ?? []) {
    if (!openAmbition(a) || defOf(ctx, a)?.kind !== kind) continue;
    const p = personOf(ctx.world, a['person']);
    if (STAYING.has(p?.['status'] as string)) yield [a, p!];
  }
}

const parentOf = (ctx: SystemContext, child: number, p: EntityRow): boolean => {
  const c = personOf(ctx.world, child);
  return !!c && (c['mother'] === p.id || c['father'] === p.id);
};

function wed(ctx: SystemContext, e: SimEvent): void {
  const [x = 0, y = 0] = e.actors;
  for (const [a, p] of [...openOf(ctx, 'marry')]) {
    if (p.id === x || p.id === y) meet(ctx, a, p, e.id);
    else if (a['about'] === x || a['about'] === y) {
      const winner = a['about'] === x ? y : x;
      lose(ctx, a, p, winner, e.id, defOf(ctx, a)?.lost ?? '');
    }
  }
  for (const [a, p] of [...openOf(ctx, 'childWed')])
    if ((a['about'] === x || a['about'] === y) && parentOf(ctx, a['about'] as number, p))
      meet(ctx, a, p, e.id);
}

function born(ctx: SystemContext, e: SimEvent): void {
  const parents = e.actors.slice(1);
  for (const [a, p] of [...openOf(ctx, 'child')]) if (parents.includes(p.id)) meet(ctx, a, p, e.id);
}

function elder(ctx: SystemContext, e: SimEvent): void {
  const chosen = e.actors[0] ?? 0;
  for (const [a, p] of [...openOf(ctx, 'elder')])
    if (p.id === chosen) meet(ctx, a, p, e.id);
    else countOnce(ctx, a, p, chosen, e.id);
}

function calling(ctx: SystemContext, e: SimEvent): void {
  const who = e.actors[0] ?? 0;
  const row = (ctx.world.entities['calling'] ?? []).findLast((r) => r['person'] === who);
  if (row?.['calling'] !== 'master') return;
  for (const [a, p] of [...openOf(ctx, 'title')])
    if (p.id === who) meet(ctx, a, p, e.id);
    else lose(ctx, a, p, who, e.id, defOf(ctx, a)?.lost ?? '');
}

function died(ctx: SystemContext, e: SimEvent): void {
  const dead = e.actors[0] ?? 0;
  for (const [a, p] of [...openOf(ctx, 'outlive')]) if (a['about'] === dead) meet(ctx, a, p, e.id);
  for (const [a, p] of [...openOf(ctx, 'childWed')]) {
    if (a['about'] !== dead) continue;
    const next = nextChild(ctx.world, p);
    if (next) a['about'] = next;
    else giveUp(ctx, a, p, e.id, ctx.content.self.gone);
  }
  for (const a of ctx.world.entities['ambition'] ?? [])
    if (a['person'] === dead && openAmbition(a)) ctx.state[`died#${a.id}`] = ctx.world.tick;
  delete ctx.state[`life#${dead}`];
}

function buried(ctx: SystemContext, e: SimEvent): void {
  const dead = personOf(ctx.world, e.actors[0]);
  if (!dead) return;
  for (const a of ctx.world.entities['ambition'] ?? [])
    if (a['person'] === dead.id && openAmbition(a)) diedWanting(ctx, a, dead, e.id);
}

function lord(ctx: SystemContext, e: SimEvent): void {
  for (const [a, p] of [...openOf(ctx, 'lord')]) meet(ctx, a, p, e.id);
}

const HANDLERS: Readonly<Record<string, Handler>> = {
  'family.wed': wed,
  'family.born': born,
  'colony.elder': elder,
  'calling.taken': calling,
  'health.died': died,
  'health.buried': buried,
  'lord.came': lord,
};

/** Settles what `fresh` ledger lines settle. */
export function settleLines(ctx: SystemContext, fresh: readonly SimEvent[]): void {
  for (const e of fresh) HANDLERS[e.type]?.(ctx, e);
}

/** Daily: an open ambition whose holder left is closed quietly, and one whose holder died and
 * lies unburied `goneDays` after (q5 asks a burial line, which never came). */
export function sweep(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  for (const a of world.entities['ambition'] ?? []) {
    if (!openAmbition(a)) continue;
    const status = personOf(world, a['person'])?.['status'] as string | undefined;
    if (status && STAYING.has(status)) continue;
    const died = state[`died#${a.id}`];
    if (!status || !DEAD.has(status)) endQuietly(ctx, a, 'left');
    else if (world.tick - (died ?? 0) >= content.self.ambition.goneDays * TICKS_PER_DAY)
      endQuietly(ctx, a, 'died');
  }
}
