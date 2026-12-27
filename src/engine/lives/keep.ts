// What is kept of each life (Phase 8P Slice 6, V-420): each new ledger line that content calls a
// moment goes on the life of whoever it happened to; and whom the valley tells of.
import {
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type MomentDef,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import {
  addEntity,
  people,
  personOf,
  removeEntity,
  tableOf,
  ofPerson,
  entityOf,
} from '../entity/index.ts';
import { grown, underAge } from '../family/index.ts';
import { recordOf } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { lifeRow, ofValley } from './tables.ts';

type Entry = readonly [index: number, def: MomentDef];

const byContent = new WeakMap<EngineContent, Map<string, Entry[]>>();

/** The moments content makes of each event type, with their place in the list. */
function entriesOf(content: EngineContent, type: string): readonly Entry[] {
  let byType = byContent.get(content);
  if (!byType) {
    byContent.set(content, (byType = new Map()));
    for (const [i, def] of content.lives.moments.entries())
      byType.set(def.event, [...(byType.get(def.event) ?? []), [i, def]]);
  }
  return byType.get(type) ?? [];
}

const NTH = { first: 0, second: 1, third: 2 } as const;

/** Whose moment line `e` is by `who`. */
function whose(world: WorldState, e: SimEvent, who: MomentDef['who']): number[] {
  const first = e.actors[0];
  if (who === 'all') return [...e.actors];
  if (who === 'rest') return e.actors.slice(1);
  if (who !== 'partner' && who !== 'parent' && who !== 'child')
    return e.actors.slice(NTH[who], NTH[who] + 1);
  const lost = personOf(world, first);
  if (!lost) return [];
  const isKin = {
    partner: (p: EntityRow) => p['partner'] === first,
    parent: (p: EntityRow) => lost['mother'] === p.id || lost['father'] === p.id,
    child: (p: EntityRow) => p['mother'] === first || p['father'] === first,
  }[who];
  return people(world).flatMap((p) => (ofValley(p) && isKin(p) ? [p.id] : []));
}

/** Whether the entry holds of `p` in line `e`. A secret about a child is never kept (V-390). */
function fits(ctx: SystemContext, def: MomentDef, e: SimEvent, p: EntityRow): boolean {
  if (p['status'] === 'stranger') return false;
  const { world, content } = ctx;
  if ((def.secret || def.grown) && !grown(world, content, p)) return false;
  if (def.secret && underAge(world, content, p)) return false;
  const names = def.named && String(e.data[def.named]).split(/, | and /);
  if (names && !names.includes(p['name'] as string)) return false;
  return Object.entries(def.if ?? {}).every(([slot, starts]) =>
    starts.some((s) => String(e.data[slot]).startsWith(s)),
  );
}

/** Opens the life of `p`, from the line they came by. */
function open(world: WorldState, p: EntityRow): EntityRow {
  const came = ((p['bornLine'] as number) || (p['arrived'] as number)) ?? 0;
  addEntity(world, 'life', { person: p.id, came, lines: [], defs: [], known: 0 });
  return lifeRow(world, p.id)!;
}

/** Writes what line `e` is in the lives of those it happened to: one entry each, the first that
 * fits. A line about someone whose life was let go opens none again. */
export function keep(ctx: SystemContext, e: SimEvent): void {
  const { world, content } = ctx;
  const told = new Set<number>();
  for (const [index, def] of entriesOf(content, e.type))
    for (const id of whose(world, e, def.who)) {
      const p = personOf(world, id);
      if (told.has(id) || !p || !fits(ctx, def, e, p)) continue;
      told.add(id);
      const row = lifeRow(world, id) ?? (ofValley(p) ? open(world, p) : undefined);
      if (!row) continue;
      (row['lines'] as number[]).push(e.id);
      (row['defs'] as number[]).push(index);
    }
}

/** Whom line `e` makes the valley tell of: a byname's bearer, whom a song, carved stone or board is
 * about, and those a turning point names. */
function toldOf(world: WorldState, e: SimEvent): readonly number[] {
  if (e.type === 'tale.byname') return e.actors.slice(0, 1);
  if (e.type === 'turning.point') return e.actors;
  const made =
    e.type === 'song.made'
      ? tableOf(world, 'song').find((s) => s['made'] === e.id)
      : e.type === 'mark.carved'
        ? tableOf(world, 'stone').find((s) => s['line'] === e.id)
        : e.type === 'mark.wallCarved'
          ? tableOf(world, 'board').find((s) => s['line'] === e.id)
          : undefined;
  const about = made && entityOf(world, 'story', made['story'] as number)?.['about'];
  return about ? [about as number] : [];
}

/** Marks the lives line `e` makes the valley tell of: theirs are kept for good. */
export function mark(world: WorldState, e: SimEvent): void {
  for (const id of toldOf(world, e)) {
    const row = lifeRow(world, id);
    if (row && !row['known']) row['known'] = e.id;
  }
}

/** The tick of a life's last moment, else of the line they came by. */
const lastTick = (world: WorldState, row: EntityRow): number =>
  recordOf(world, (row['lines'] as number[]).at(-1) ?? (row['came'] as number))?.tick ?? 0;

/** Whom the Fair Folk hold and may yet send home. */
const awaited = (world: WorldState, person: number): boolean =>
  ofPerson(world, 'taken', person).some((t) => !t['done']);

/** The first minute and each midnight: everyone of the valley has a life kept, and the dead and gone the valley doesn't tell
 * of lose theirs after `keepDays`. */
export function sweep(ctx: SystemContext): void {
  const { world, content } = ctx;
  const kept = new Set(tableOf(world, 'life').map((r) => r['person']));
  for (const p of people(world)) if (ofValley(p) && !kept.has(p.id)) open(world, p);
  const before = world.tick - content.lives.keepDays * TICKS_PER_DAY;
  for (const row of [...tableOf(world, 'life')]) {
    if (row['known'] || lastTick(world, row) >= before) continue;
    const id = row['person'] as number;
    if (!ofValley(personOf(world, id)) && !awaited(world, id)) removeEntity(world, 'life', row.id);
  }
}
