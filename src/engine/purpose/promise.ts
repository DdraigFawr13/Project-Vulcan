// The founding promise (Phase 8P Slice 5, V-418). In the first days the player may make one of the
// three the founders ask for (`makePromise`): it sets its laws, one of them the day a lord claims
// the valley. It is for good. Only the player's own order, a law set to what it `breaks`, or what
// it says of itself (`fails`), breaks it: who holds the valley to it remembers it for good,
// standing falls and a tale goes round. If the asker goes, their closest kin or friend holds it,
// else the chronicle alone. Judged once a year (judge.ts).
import { addCause } from '../colony/index.ts';
import {
  TICKS_PER_DAY,
  type Command,
  type EntityRow,
  type EngineContent,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { addEntity, alive, kinOf, personOf, personName, ofPerson } from '../entity/index.ts';
import { bondOf, grown } from '../family/index.ts';
import { recordOf } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import { refuse, type SystemContext } from '../sim/index.ts';
import { apprenticesOf, taughtOf } from '../teach/index.ts';
import { askedPromises } from './draw.ts';
import { pull } from './levers.ts';
import { fill, promiseDef, promiseRow } from './tables.ts';

/** Whether the valley may still make a promise: none made nor passed over, in its first days. */
export const mayPromise = (world: WorldState, content: EngineContent): boolean =>
  !promiseRow(world) &&
  !world.systems['purpose']?.['passed'] &&
  world.tick < content.purpose.promise.days * TICKS_PER_DAY;

/** `makePromise {promise}`: one of those the founders ask for, in the first days, once. */
export function makePromise(ctx: SystemContext, command: Command, cause: number): void {
  const { world, content, state } = ctx;
  const asked = mayPromise(world, content)
    ? askedPromises(world, content).find((a) => a.def.id === command.data['promise'])
    : undefined;
  if (!asked) return refuse(ctx, 'makePromise', 'no such promise asked', cause);
  const { def, by } = asked;
  const line = ctx.emit('promise.made', {
    causes: [cause, by['arrived'] as number].filter((l) => l > 0),
    actors: [by.id],
    data: { asker: by['name'] as string, promise: def.name },
  });
  addEntity(world, 'promise', {
    ...{ kind: def.id, by: by.id, line, at: world.tick, holder: by.id, waits: def.waits ? 1 : 0 },
    ...{ broken: 0, cost: 0, brokeAt: 0, how: '', healed: 0, n: 0, last: 0, judged: 0, kept: 0 },
  });
  state['seen'] = line;
  if (!def.waits) setLaws(ctx, promiseRow(world)!, line);
}

/** `passPromise {}`: the valley promises nothing, and is not asked again (state `passed`). */
export function passPromise(ctx: SystemContext, _command: Command, cause: number): void {
  if (!mayPromise(ctx.world, ctx.content))
    return refuse(ctx, 'passPromise', 'no promise asked', cause);
  ctx.state['passed'] = 1;
}

/** Sets the promise's laws, citing `cause`. */
function setLaws(ctx: SystemContext, row: EntityRow, cause: number): void {
  const { sets } = promiseDef(ctx.content, row);
  pull(
    ctx,
    sets.map((s) => ({ lever: 'law' as const, id: s.law, to: s.to })),
    cause,
  );
}

/** Whether line `e` is a law set by the player to what the promise breaks on. */
function brokenBy(world: WorldState, content: EngineContent, row: EntityRow, e: SimEvent): boolean {
  if (e.type !== 'law.set') return false;
  const cause = recordOf(world, e.causes[0] ?? 0);
  if (!cause || cause.type !== 'command.applied') return false;
  return Object.entries(promiseDef(content, row).breaks).some(([id, settings]) => {
    const law = content.laws.laws.find((l) => l.id === id);
    const s = law?.settings.find((x) => settings.includes(x.id) && x.name === e.data['setting']);
    return !!s && law!.law === e.data['law'];
  });
}

/** A master of the valley's own (no guest) who died having taught nobody: at `teach.master` or more in a skill, with no pupil. */
function untaught(world: WorldState, content: EngineContent, person: number): boolean {
  const master = ofPerson(world, 'skill', person).some(
    (s) => (s['level'] as number) >= content.teach.master,
  );
  return (
    master &&
    !((personOf(world, person)?.['guest'] as number) > 0) &&
    !taughtOf(world).some((t) => t['teacher'] === person) &&
    !apprenticesOf(world).some((a) => a['master'] === person)
  );
}

/** How line `e` breaks the promise, in words, or '' when it does not. */
function breach(world: WorldState, content: EngineContent, row: EntityRow, e: SimEvent): string {
  if (brokenBy(world, content, row, e))
    return `the ${e.data['law'] as string} was set to ${e.data['setting'] as string}`;
  const { fails } = promiseDef(content, row);
  if (fails === 'hungry' && e.type === 'colony.standing' && e.data['cause'] === 'storeOut')
    return 'the store ran out and folk went to bed hungry';
  if (
    fails === 'untaught' &&
    e.type === 'health.died' &&
    untaught(world, content, e.actors[0] ?? 0)
  )
    return `${personName(world, e.actors[0])} died a master, having taught nobody`;
  return '';
}

/** The day the calendar's year began. */
export const yearStart = (content: EngineContent, tick: number): number => {
  const year = content.calendar.daysPerMonth * content.calendar.monthsPerYear * TICKS_PER_DAY;
  return Math.floor(tick / year) * year;
};

/** Breaks the promise on line `e`: its cost comes once a year at most. */
function breakPromise(ctx: SystemContext, row: EntityRow, e: SimEvent, how: string): void {
  const { world, content } = ctx;
  const p = content.purpose.promise;
  if (row['broken'] && (row['brokeAt'] as number) >= yearStart(content, e.tick)) return;
  const asker = personName(world, row['by']);
  const def = promiseDef(content, row);
  const holder = alive(world).find((q) => q.id === row['holder']);
  const line = ctx.emit('promise.broken', {
    causes: [e.id, row['line'] as number],
    actors: holder ? [holder.id] : [],
    data: { asker, promise: def.name, how },
  });
  const text = fill(p.broken.text, { asker });
  const cost = addCause(ctx, 'promiseBroken', p.broken, text, [line]);
  if (holder) {
    const own = holder.id === row['by'];
    const memory = own ? p.memories.broken : p.memories.carried;
    addMemory(ctx, holder.id, memory, line, own ? 0 : (row['by'] as number));
  }
  Object.assign(row, { broken: line, cost, brokeAt: e.tick, how, healed: 0 });
}

/** The lines written since the promise was last followed: while paused, those of a lever just moved. */
function freshLines({ log, systems }: WorldState): SimEvent[] {
  const seen = systems['purpose']?.['seen'] ?? 0;
  let k = log.length;
  while (k > 0 && log[k - 1]!.id > seen) k -= 1;
  return log.slice(k);
}

/** How the promise was broken this year, by a lever moved while paused too, or ''. */
export function brokenHow(world: WorldState, content: EngineContent, row: EntityRow): string {
  if (row['broken'] && (row['brokeAt'] as number) >= yearStart(content, world.tick))
    return row['how'] as string;
  for (const e of freshLines(world)) {
    const how = breach(world, content, row, e);
    if (how) return how;
  }
  return '';
}

/** Each new line once: what the year's judgement counts, the lord's coming, and any breach. */
export function followPromise(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const row = promiseRow(world);
  if (!row) return;
  const fresh = freshLines(world);
  if (!fresh.length) return;
  state['seen'] = fresh.at(-1)!.id;
  const def = promiseDef(content, row);
  for (const e of fresh) {
    if (def.tally.lines.includes(e.type)) {
      row['n'] = (row['n'] as number) + 1;
      row['last'] = e.id;
    }
    if (row['waits'] && e.type === def.waits) {
      row['waits'] = 0;
      setLaws(ctx, row, e.id);
      continue;
    }
    const how = breach(world, content, row, e);
    if (how) breakPromise(ctx, row, e, how);
  }
}

/** The closest of `p`'s living kin, else their closest friend, else nobody. */
function closest(world: WorldState, content: EngineContent, p: EntityRow): EntityRow | undefined {
  const close = (q: EntityRow) => (bondOf(world, p.id, q.id)?.['close'] as number | undefined) ?? 0;
  const near = alive(world)
    .filter((q) => q.id !== p.id && grown(world, content, q))
    .filter((q) => kinOf(world, p, q.id) || close(q) >= content.teach.friend);
  return near.sort(
    (a, b) =>
      Number(kinOf(world, p, b.id)) - Number(kinOf(world, p, a.id)) ||
      close(b) - close(a) ||
      a.id - b.id,
  )[0];
}

/** Each day: when whoever holds the valley to it is dead or gone, their closest does. */
export function handOn(ctx: SystemContext): void {
  const { world, content } = ctx;
  const row = promiseRow(world);
  const holder = row && personOf(world, row['holder']);
  if (!row || !holder || !['dead', 'buried', 'gone', 'left'].includes(holder['status'] as string))
    return;
  const next = closest(world, content, holder);
  row['holder'] = next?.id ?? 0;
  ctx.emit(next ? 'promise.carried' : 'promise.alone', {
    causes: [row['line'] as number, ...goneLine(world, holder.id)],
    actors: next ? [next.id] : [],
    data: {
      asker: holder['name'] as string,
      promise: promiseDef(content, row).name,
      ...(next && { name: next['name'] as string }),
    },
  });
}

/** The line that says how `person` went, while the ledger still holds it. */
const goneLine = (world: WorldState, person: number): number[] =>
  world.log
    .filter((e) => ['health.died', 'defy.left'].includes(e.type) && e.actors[0] === person)
    .slice(-1)
    .map((e) => e.id);
