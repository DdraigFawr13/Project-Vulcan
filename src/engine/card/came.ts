// What came of a choice (Phase 8P Slice 3, V-395, docs/WHAT_CAME_OF_IT.md). Each minute the new
// ledger lines are followed from two kinds of root: a card's choice (its `card.chosen` line, or for
// Say nothing the line the card answered) and each law's setting now (the line that set it, by the
// player, the lord or custom). A line follows from a root when a line it cites does; it carries the
// root on unless its kind is one of `came.stop` (talk, tellings, moods, standing, another law's
// change), except the change a choice made itself. A line is counted as a result unless its kind is
// one of `came.echo` (the change, a person's answer, talk). A moot line that names a law counts only
// for that law. A choice is followed to the end of the next season, or until its law is set again
// by something else (`until`); a law's results count from the start of the year or its setting.
// Rows: `came` (every line followed, pruned when its root's time ends) and `cameFirst` (the first
// counted line of each kind, kept and held, so "Because you chose" and "why?" outlive the week).
// Reads the ledger only; writes no line, so the ledger is the same with or without it.
import {
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { addEntity, rowsVersion, tableOf } from '../entity/index.ts';
import { findEvent, linesAfter, notableOf, type Notable } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** An owner's key: `c<card row>` for a choice, `l<law id>` for a law. */
type Owner = string;

/** A choice's rows go in `cameCard`, held so "why?" walks from a late result to the card; a
 * law's in `came`, not held. */
const tableFor = (owner: Owner): string => (owner.startsWith('c') ? 'cameCard' : 'came');
const TABLES = ['came', 'cameCard'] as const;

interface Index {
  /** Each table's rows and version, as the index was built from them. */
  seen: string;
  /** Line id to the owners it carries on, each with its depth. */
  by: Map<number, Map<Owner, number>>;
  /** Lines given an owner since the index was last put in the tables' order (`tidy`). */
  fresh: Set<number>;
}
const indexes = new WeakMap<WorldState, Index>();
const notables = new WeakMap<EngineContent, Notable>();

const tableRows = new WeakMap<readonly EntityRow[], number>();
let tableCount = 0;

/** The tables' identity and versions, as one key. */
function seenOf(world: WorldState): string {
  return TABLES.map((t) => {
    const rows = world.entities[t];
    if (!rows) return '';
    if (!tableRows.has(rows)) tableRows.set(rows, ++tableCount);
    return `${tableRows.get(rows)}.${rowsVersion(rows)}`;
  }).join(':');
}

function indexOf(world: WorldState): Index {
  const seen = seenOf(world);
  const had = indexes.get(world);
  if (had && had.seen === seen) return had;
  const by = new Map<number, Map<Owner, number>>();
  for (const t of TABLES)
    for (const r of tableOf(world, t))
      if (r['pass']) carry(by, r['line'] as number, r['owner'] as string, r['depth'] as number);
  const index = { seen, by, fresh: new Set<number>() };
  indexes.set(world, index);
  return index;
}

function carry(by: Index['by'], line: number, owner: Owner, depth: number): void {
  const m = by.get(line) ?? new Map<Owner, number>();
  if (!m.has(owner) || m.get(owner)! > depth) m.set(owner, depth);
  by.set(line, m);
}

/** Whether a line is an alert: a weightier result than one that is not. */
export function notableLine(content: EngineContent, e: SimEvent): boolean {
  let n = notables.get(content);
  if (!n) notables.set(content, (n = notableOf(content.events)));
  return n(e);
}

/** A season boundary: the end of the season after the one `tick` falls in. */
export function followUntil(content: EngineContent, tick: number): number {
  const season = seasonTicks(content);
  return (Math.floor(tick / season) + content.cards.came.seasons) * season;
}

/** A season's length in ticks, from the calendar. */
export const seasonTicks = ({ calendar }: EngineContent): number =>
  ((calendar.daysPerMonth * calendar.monthsPerYear) / calendar.seasons.length) * TICKS_PER_DAY;

/** A row of `came`, written and indexed. */
function keep(
  ctx: SystemContext,
  owner: Owner,
  line: SimEvent | number,
  depth: number,
  pass: boolean,
): void {
  const { world } = ctx;
  const id = typeof line === 'number' ? line : line.id;
  const type = typeof line === 'number' ? '' : line.type;
  const index = indexOf(world);
  const row = { owner, line: id, depth, pass: pass ? 1 : 0, type, at: world.tick };
  addEntity(world, tableFor(owner), row);
  // The index follows the row it was built from, so it is not built again for every row.
  index.seen = seenOf(world);
  if (!pass) return;
  carry(index.by, id, owner, depth);
  index.fresh.add(id);
}

/** A choice's root: its `card.chosen` line, or the card's own line for Say nothing. */
export function followChoice(ctx: SystemContext, row: EntityRow, root: number): void {
  Object.assign(row, { chosen: ctx.world.tick, until: followUntil(ctx.content, ctx.world.tick) });
  row['came'] = 0;
  keep(ctx, `c${row.id}`, root, 0, true);
}

/** The owners live now: choices within their time, and every law. */
function live(world: WorldState): Map<Owner, EntityRow> {
  const m = new Map<Owner, EntityRow>();
  for (const r of tableOf(world, 'card'))
    if (r['state'] === 'answered' && world.tick < ((r['until'] as number) ?? 0))
      m.set(`c${r.id}`, r);
  for (const r of tableOf(world, 'law')) m.set(`l${r['law'] as string}`, r);
  return m;
}

/** A law set anew starts again from its new line; returns the lines it was set by before. */
function rootLaws(ctx: SystemContext): [number, number][] {
  const { world, state } = ctx;
  const moved: [number, number][] = [];
  for (const law of tableOf(world, 'law')) {
    const key = `l${law['law'] as string}`;
    const line = law['line'] as number;
    const before = state[`root:${key}`];
    if (before === line) continue;
    state[`root:${key}`] = line;
    drop(world, (r) => r['owner'] === key);
    const firsts = tableOf(world, 'cameFirst');
    if (firsts.some((r) => r['owner'] === key))
      world.entities['cameFirst'] = firsts.filter((r) => r['owner'] !== key);
    keep(ctx, key, line, 0, true);
    if (before !== undefined) moved.push([before, line]);
  }
  return moved;
}

/** A choice whose law change was set over by a line that does not follow from it stops there. */
function undone(
  ctx: SystemContext,
  owners: Map<Owner, EntityRow>,
  moved: [number, number][],
): void {
  const by = indexOf(ctx.world).by;
  for (const [before, line] of moved)
    for (const [owner, card] of owners)
      if (owner.startsWith('c') && by.get(before)?.has(owner) && !by.get(line)?.has(owner))
        Object.assign(card, {
          ...{ until: ctx.world.tick, undone: ctx.world.tick },
          undoneYou: byCommand(ctx.world, line) ? 1 : 0,
        });
}

/** Whether line `id` was written by a player's order (it cites a `command.applied` line). */
function byCommand(world: WorldState, id: number): boolean {
  const e = findEvent(world.log, id);
  const cause = e && 'causes' in e ? e.causes[0] : undefined;
  return cause !== undefined && findEvent(world.log, cause)?.type === 'command.applied';
}

/** Removes the `came` rows `gone` picks, from the index too: it is long, and most of it stays. */
function drop(world: WorldState, gone: (r: EntityRow) => boolean): void {
  const index = indexOf(world);
  let dropped = false;
  for (const t of TABLES) {
    const rows = tableOf(world, t);
    const kept: EntityRow[] = [];
    for (const r of rows)
      if (!gone(r)) kept.push(r);
      else if (r['pass']) uncarry(index.by, r['line'] as number, r['owner'] as string);
    if (kept.length === rows.length) continue;
    world.entities[t] = kept;
    dropped = true;
  }
  if (dropped) tidy(world, index);
}

function uncarry(by: Index['by'], line: number, owner: Owner): void {
  const m = by.get(line);
  m?.delete(owner);
  if (m && !m.size) by.delete(line);
}

/** After a drop the index reads as one built from the tables would: a line's owners in the tables'
 * order, laws before choices (results are written in that order). */
function tidy(world: WorldState, index: Index): void {
  for (const line of index.fresh) {
    const m = index.by.get(line);
    if (!m || m.size < 2) continue;
    const owners = [...m];
    const of = (t: string) => owners.filter(([o]) => tableFor(o) === t);
    index.by.set(line, new Map(TABLES.flatMap(of)));
  }
  index.fresh.clear();
  index.seen = seenOf(world);
}

/** Each minute: the new lines followed from every live root. */
export function followCame(ctx: SystemContext): void {
  const { world, state } = ctx;
  const fresh = linesAfter(world.log, state['came'] ?? 0);
  if (!fresh.length) return;
  state['came'] = fresh.at(-1)!.id;
  const owners = live(world);
  for (const e of fresh) {
    const law = e.type === 'law.set' || e.type === 'law.custom';
    const moved = law ? rootLaws(ctx) : [];
    follow(ctx, e, owners);
    undone(ctx, owners, moved);
  }
  rootLaws(ctx);
}

/** The live owners a line follows from, each at its depth (a command's line keeps its cause's). */
function ownersOf(by: Index['by'], owners: Map<Owner, EntityRow>, e: SimEvent): Map<Owner, number> {
  const found = new Map<Owner, number>();
  const step = e.type === 'command.applied' ? 0 : 1;
  for (const cause of e.causes)
    for (const [owner, depth] of by.get(cause) ?? [])
      if (owners.has(owner) && (!found.has(owner) || found.get(owner)! > depth + step))
        found.set(owner, depth + step);
  return found;
}

function follow(ctx: SystemContext, e: SimEvent, owners: Map<Owner, EntityRow>): void {
  const { world, content } = ctx;
  const c = content.cards.came;
  const by = indexOf(world).by;
  const named = typeof e.data['law'] === 'string' ? (e.data['law'] as string) : undefined;
  for (const [owner, depth] of ownersOf(by, owners, e)) {
    const row = owners.get(owner)!;
    if (by.get(e.id)?.has(owner)) continue;
    if (owner.startsWith('l') && named !== undefined && !lawNamed(content, row, named)) continue;
    const pass = !c.stop.includes(e.type) || (depth <= 1 && leverOf(content, row));
    const counted = !c.echo.includes(e.type);
    if (!pass && !counted) continue;
    keep(ctx, owner, e, depth, pass);
    if (counted) result(ctx, owner, row, e);
  }
}

/** Whether a row is a card answered with a lever: the change it made carries on even where its
 * kind would not (a law's own `law.set`). */
function leverOf(content: EngineContent, row: EntityRow): boolean {
  if (row['state'] !== 'answered') return false;
  const def = content.cards.kinds.find((k) => k.id === row['kind']);
  return !!def?.plates.find((p) => p.id === row['plate'])?.lever;
}

/** Whether a line naming law `named` (its sheet name) is about this law row's law. */
function lawNamed(content: EngineContent, row: EntityRow, named: string): boolean {
  return content.laws.laws.find((l) => l.id === row['law'])?.law === named;
}

/** A counted result: the choice's count, the first of its kind kept, and the choice's weightiest
 * (the first alert among the firsts, else the first), so the weightiest keeps its words. */
function result(ctx: SystemContext, owner: Owner, row: EntityRow, e: SimEvent): void {
  const { world, content } = ctx;
  const card = owner.startsWith('c');
  if (card) row['came'] = ((row['came'] as number) || 0) + 1;
  const since = card ? 0 : yearStart(world, content);
  const firsts = tableOf(world, 'cameFirst');
  const kept = (r: EntityRow) =>
    r['owner'] === owner && r['type'] === e.type && (r['at'] as number) >= since;
  if (firsts.some(kept)) return;
  addEntity(world, 'cameFirst', { owner, line: e.id, type: e.type, at: world.tick });
  const alert = notableLine(content, e);
  if (card && (!row['best'] || (alert && !row['bestAlert'])))
    Object.assign(row, { best: e.id, bestAlert: alert ? 1 : 0 });
}

const yearStart = (world: WorldState, content: EngineContent): number => {
  const year = content.calendar.daysPerMonth * content.calendar.monthsPerYear * TICKS_PER_DAY;
  return Math.floor(world.tick / year) * year;
};

/** Hourly: rows of choices past their time go, and laws' rows from before this year but the
 * answers and other direct lines of a standing law, which later lines still cite (a full plate
 * cites its taker's answer). */
export function pruneCame(ctx: SystemContext): void {
  const { world, content } = ctx;
  const owners = live(world);
  const since = yearStart(world, content);
  drop(world, (r) =>
    (r['owner'] as string).startsWith('c')
      ? !owners.has(r['owner'] as string)
      : (r['depth'] as number) > 1 && (r['at'] as number) < since,
  );
  const firsts = tableOf(world, 'cameFirst');
  const old = (r: EntityRow) =>
    (r['owner'] as string).startsWith('l') && (r['at'] as number) < since;
  if (firsts.some(old)) world.entities['cameFirst'] = firsts.filter((r) => !old(r));
}
