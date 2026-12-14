// Each turning point's mark (6U Slice 6, V-285 q4): the feud (a lasting grudge between two
// households), the lean fails (its tale: the work place stands empty), the elder dies (a tale), the
// newcomer family (their kin follow: band strangers reads state `kin`), the hard season (a tale
// and a lasting memory for those who felt it), the lord's hard year (a faction against the Lord
// law held a year), someone steps onto a path (the storyteller's push, dark `pushPath`). Each
// cites its kept cause; one whose cause no longer stands is not ready and is never drawn.
import {
  clockAt,
  list,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type EventData,
  type TurningKind,
  type TurningMark,
  type WorldState,
} from '../core/index.ts';
import { householdOf } from '../build/index.ts';
import { askOf, troubleFaction } from '../colony/index.ts';
import { nearestPath, pushPath } from '../dark/index.ts';
import { addEntity, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { addMemory } from '../needs/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { causeOf } from './causes.ts';

const living = (world: WorldState, id: number): boolean =>
  personOf(world, id)?.['status'] === 'alive';
const nameOf = (world: WorldState, id: number): string =>
  (personOf(world, id)?.['name'] as string | undefined) ?? 'someone';
const grownLiving = (world: WorldState, content: EngineContent, id: number): boolean =>
  living(world, id) && grown(world, content, personOf(world, id)!);

/** The two households a feud would set apart, if both stand and differ. */
function houses(world: WorldState, c: EntityRow): [number[], number[]] | undefined {
  const ha = householdOf(world, c['a'] as number).filter((id) => living(world, id));
  const hb = householdOf(world, c['b'] as number).filter((id) => living(world, id));
  if (!ha.length || !hb.length || ha.some((id) => hb.includes(id))) return undefined;
  return [ha, hb];
}

/** The trouble a kept cause names (its content index in `a`). */
const troubleOf = (content: EngineContent, c: EntityRow) =>
  content.colony.troubles.kinds[(c['a'] as number) - 1];

/** The kind's entry; every kind the system asks for is one (`colony.turning.kinds`). */
const kindDef = (content: EngineContent, k: string): TurningKind =>
  content.colony.turning.kinds.find((x) => x.id === k)!;

/** The cause's trouble (the lord's burden) has a law step left and no faction stands on it asking
 * another (one asking the same step is joined, colony `troubleFaction`). */
function lordOpen(world: WorldState, content: EngineContent, c: EntityRow): boolean {
  const t = troubleOf(content, c);
  const ask = t && askOf(world, content, t);
  return (
    !!ask &&
    !(world.entities['faction'] ?? []).some(
      (f) => f['law'] === ask.def.id && f['asks'] !== ask.asks,
    )
  );
}

/** Whether kind `k` has a cause within `recall` days that still stands. */
export function ready(world: WorldState, content: EngineContent, k: string): boolean {
  const mark = kindDef(content, k).mark;
  if (mark === 'path') return !!nearestPath(world, content);
  const c = causeOf(world, k);
  const recall = content.colony.turning.recall * TICKS_PER_DAY;
  if (!c || !c['line'] || world.tick - (c['at'] as number) > recall) return false;
  if (mark === 'feud') return !!houses(world, c);
  if (mark === 'family') return living(world, c['a'] as number);
  if (mark === 'lord')
    return (
      lordOpen(world, content, c) &&
      (c['who'] as number[]).some((id) => grownLiving(world, content, id))
    );
  if (mark === 'hard') {
    const t = troubleOf(content, c);
    const heard = world.systems['colony']?.[`heard:${t?.id ?? ''}`] ?? -1;
    return !!t && heard < (c['at'] as number);
  }
  return true;
}

/** The words a kind's line fills in, and whom it is about. */
function words(world: WorldState, content: EngineContent, k: TurningMark, c: EntityRow) {
  const [a, b] = [c['a'] as number, c['b'] as number];
  if (k === 'feud') return { data: { a: nameOf(world, a), b: nameOf(world, b) }, actors: [a, b] };
  if (k === 'elder') return { data: { name: nameOf(world, a) }, actors: [a] };
  if (k === 'lean')
    return { data: { lean: content.leans.kinds[a - 1]?.name ?? 'lean' }, actors: [] };
  if (k === 'family') {
    const place = (personOf(world, a)?.['home'] as string | undefined) ?? 'their old home';
    return { data: { names: list([nameOf(world, a), nameOf(world, b)]), place }, actors: [a, b] };
  }
  if (k === 'hard') {
    const season = content.calendar.seasons[clockAt(c['at'] as number, content.calendar).season];
    const trouble = content.colony.troubles.kinds[a - 1]?.name ?? 'want';
    return { data: { season: season ?? 'season', trouble }, actors: [] };
  }
  // The lord's hard year: those who felt it when it was spoken, still living.
  const who = (c['who'] as number[]).filter((id) => grownLiving(world, content, id));
  return { data: { names: list(who.map((id) => nameOf(world, id))) }, actors: who };
}

const fill = (text: string, data: EventData): string =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(data[key] ?? ''));

/** Kind `k`'s turning point now: its line, citing its cause, and its mark; 0 if none came. */
export function turn(ctx: SystemContext, k: string): number {
  const { world, content } = ctx;
  const def = kindDef(content, k);
  if (def.mark === 'path') return pathTurn(ctx, def);
  const c = causeOf(world, k)!;
  const { data, actors } = words(world, content, def.mark, c);
  const cause = c['line'] as number;
  const line = ctx.emit('turning.point', {
    causes: [cause],
    actors,
    data: { kind: k, what: fill(def.what, data), ...data },
  });
  addEntity(world, 'turning', { kind: k, line, cause, at: world.tick });
  markOf(ctx, def.mark, c, line, actors);
  c['line'] = 0;
  return line;
}

function markOf(
  ctx: SystemContext,
  k: TurningMark,
  c: EntityRow,
  line: number,
  actors: number[],
): void {
  const { world, content, state } = ctx;
  const t = content.colony.turning;
  const grownUp = (id: number) => grown(world, content, personOf(world, id)!);
  if (k === 'feud') {
    const [ha, hb] = houses(world, c)!;
    for (const id of ha.filter(grownUp)) addMemory(ctx, id, t.feud, line, c['b'] as number);
    for (const id of hb.filter(grownUp)) addMemory(ctx, id, t.feud, line, c['a'] as number);
  } else if (k === 'hard') {
    for (const id of c['who'] as number[]) if (living(world, id)) addMemory(ctx, id, t.hard, line);
  } else if (k === 'family') {
    const home = personOf(world, c['a'] as number)?.['home'];
    const at = neighboursOf(world.seed, content).findIndex((n) => n.name === home);
    const kinAt = world.tick + t.kin * TICKS_PER_DAY;
    if (at >= 0) Object.assign(state, { kin: line, kinAt, kinFrom: at + 1 });
  } else if (k === 'lord')
    troubleFaction(
      ctx,
      troubleOf(content, c)?.id ?? '',
      actors,
      line,
      world.tick + t.lordHold * TICKS_PER_DAY,
    );
}

/** Someone steps onto a path: their opening, then the turning point citing it. */
function pathTurn(ctx: SystemContext, def: TurningKind): number {
  const opened = pushPath(ctx);
  if (!opened) return 0;
  const p = ctx.world.log.at(-1)!.actors?.[0] ?? 0;
  const name = nameOf(ctx.world, p);
  const line = ctx.emit('turning.point', {
    causes: [opened],
    actors: [p],
    data: { kind: def.id, what: fill(def.what, { name }), name },
  });
  addEntity(ctx.world, 'turning', { kind: def.id, line, cause: opened, at: ctx.world.tick });
  return line;
}
