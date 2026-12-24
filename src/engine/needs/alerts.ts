// What alerts among needs and moods (8P Slice 1, V-391). A `lasting` need (food, rest, warmth,
// water) under its line is an alert once it has lasted `alerts.hours`, or at once while the person
// is sick or hurt; once an episode. A mood fallen to `alerts.miserable` is an alert, again only
// after it has been back to `alerts.steady` or better. Each hour's alerts of a kind are one line
// naming everyone, and only a day's first line of a kind is the alert (log `foldOf`); the low and
// mood lines themselves stay in the ledger.
import { ofPerson } from '../entity/index.ts';
import {
  list,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { foldOf } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** The newest line of a bout showing or an open wound, read from the health system's rows; 0
 * for none. */
export function hurtLineOf(world: WorldState, person: number): number {
  const e = world.entities;
  const rows = [
    ...(e['wound'] ?? []).filter((w) => w['person'] === person && w['state'] === 'open'),
    ...(e['ill'] ?? []).filter((r) => r['person'] === person && r['state'] === 'sick'),
  ];
  return rows.reduce((n, r) => Math.max(n, (r['line'] as number) || 1), 0);
}

/** Sick (a bout showing), hurt (an open wound) or down. */
export const sickOrHurt = (world: WorldState, person: number): boolean =>
  hurtLineOf(world, person) > 0 || ofPerson(world, 'body', person).some((b) => !!b['down']);

interface Group {
  word: string;
  how: string;
  names: string[];
  actors: number[];
  causes: number[];
}

/** The hour's alerts, gathered person by person and told together by `tellAlerts`. */
export type Alerts = Map<string, Group>;

function add(
  a: Alerts,
  key: string,
  g: Omit<Group, 'names' | 'actors' | 'causes'>,
  p: EntityRow,
  cause: number,
): void {
  const had = a.get(key) ?? { ...g, names: [], actors: [], causes: [] };
  had.names.push(p['name'] as string);
  had.actors.push(p.id);
  if (cause > 0) had.causes.push(cause);
  a.set(key, had);
}

/** A lasting need under its line, not told this episode: an alert once it has lasted (`told` 1
 * till it is met), or while the person is sick or hurt (`told` 2, kept till they are well, so a
 * hurt man hungry before each meal is told once; `risk`, asked only when needed). */
export function noteNeed(
  ctx: SystemContext,
  a: Alerts,
  p: EntityRow,
  row: EntityRow,
  def: EngineContent['life']['needs'][number],
  risk: () => boolean,
): void {
  if (!def.lasting) return;
  if (row['told'] === 2 && !risk()) row['told'] = 0;
  if (!row['low'] || row['told']) return;
  const al = ctx.content.life.alerts;
  const since = (row['since'] as number | undefined) ?? ctx.world.tick;
  const long = ctx.world.tick - since >= (al.hours * TICKS_PER_DAY) / 24;
  if (!long && !risk()) return;
  row['told'] = long ? 1 : 2;
  const how = long ? al.day : al.hurt;
  add(a, `need:${def.id}:${how}`, { word: def.lowWord, how }, p, row['line'] as number);
}

/** A mood that changed word to `word` (line `line`): fallen to Miserable and not yet told, an
 * alert; back to Steady or better, told again next time. */
export function noteMood(
  content: EngineContent,
  a: Alerts,
  p: EntityRow,
  mood: EntityRow,
  word: string,
  line: number,
): void {
  const al = content.life.alerts;
  const rank = (w: string) => content.life.mood.findIndex((m) => m.word === w);
  if (rank(word) <= rank(al.steady)) mood['told'] = 0;
  if (word !== al.miserable || mood['told']) return;
  mood['told'] = 1;
  add(a, 'mood', { word, how: '' }, p, line);
}

/** One line per kind for the hour's alerts, the day's first of each kind the alert. */
export function tellAlerts(ctx: SystemContext, a: Alerts): void {
  for (const [key, g] of a) {
    // Needs fold together, so a hard day is one alert whatever runs short (V-391).
    const fold = foldOf(ctx, key === 'mood' ? 'mood' : 'need');
    if (key === 'mood')
      ctx.emit('mood.miserable', {
        causes: g.causes,
        actors: g.actors,
        data: { names: list(g.names), fold },
      });
    else
      ctx.emit('need.lasting', {
        causes: g.causes,
        actors: g.actors,
        data: { names: list(g.names), word: g.word, how: g.how, fold },
      });
  }
}
