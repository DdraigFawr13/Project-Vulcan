// Magic seen (P7 Slice 4, V-334 q1). A spell cast where someone awake sees it is a line
// (`gift.seen`) and a tale (tales.json `gift-seen`), at most one a season for each who saw a given
// Gifted's magic. What they make of it follows their people's `magic` view (gift.json
// `seen.views`): the wary fear a witch, the licensed want the law's leave, the respected and
// honoured think well of them, the sacred revere them; each leaves a memory that leans the Strange
// ways law (fear towards Watch and Drive out, regard against). Under Watch a Gifted casts at work
// only inside their own home, outside it only with a life at stake (q2 default); a spell seen
// outside their household is marked for the moot (engine dark `gifted.ts`).
import {
  clockAt,
  list,
  pronouns,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { homeFor, householdOf, houseAt } from '../build/index.ts';
import { alive, kinOf, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { settingOf } from '../law/index.ts';
import { addMemory, seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Target } from './cast.ts';

export type View = 'fear' | 'leave' | 'well' | 'revere';

/** The setting id of the Strange ways law now. */
export const waysNow = (world: WorldState, content: EngineContent): string =>
  settingOf(world, content, content.gift.seen.law).id;

/** The season number since the start (for one tale a season). */
function seasonOf(world: WorldState, content: EngineContent): number {
  const c = clockAt(world.tick, content.calendar);
  return c.year * content.calendar.seasons.length + c.season;
}

/** Whether `p` stands inside their own household's house. */
function atHome(world: WorldState, p: EntityRow): boolean {
  const home = homeFor(world, p.id);
  const here = houseAt(world, p['x'] as number, p['y'] as number);
  if (!home || !here || p['z'] !== 0) return false;
  return here.id === home.id || here['of'] === home.id;
}

/** Whether the Strange ways law lets `p` cast this here (Watch: at home, or a life at stake). */
export function mayCast(ctx: SystemContext, p: EntityRow, t: Target): boolean {
  const { world, content } = ctx;
  if (waysNow(world, content) !== content.gift.seen.watch) return true;
  return !!t.hard?.life || p['doing'] === 'sleep' || atHome(world, p);
}

/** How someone of `culture` takes magic seen. */
export const viewOf = (content: EngineContent, p: EntityRow): View | undefined =>
  content.gift.seen.views[content.cultures.find((c) => c.id === p['culture'])?.magic ?? ''];

/** `seers` (`who=season|…`) parsed. */
function seersOf(g: EntityRow): Map<number, number> {
  const out = new Map<number, number>();
  for (const part of String(g['seers'] ?? '').split('|')) {
    const [k, n] = part.split('=');
    if (k) out.set(Number(k), Number(n));
  }
  return out;
}

/** Whether a spell seen by `seers` breaks Watch: cast outside the household where the law did
 * not allow it (no life at stake, not lying down), seen by someone not of the house and not the
 * one helped. */
function breaksWatch(ctx: SystemContext, p: EntityRow, t: Target, seers: EntityRow[]): boolean {
  const { world, content } = ctx;
  if (waysNow(world, content) !== content.gift.seen.watch) return false;
  if (t.hard?.life || p['doing'] === 'sleep') return false;
  const home = new Set(householdOf(world, p.id));
  return seers.some((q) => !home.has(q.id) && q.id !== t.helps);
}

/** The grown kin of one a spell helped hold it of the caster (a turn on the witch-hunt). */
function thankKin(ctx: SystemContext, g: EntityRow, p: EntityRow, t: Target): void {
  const { world, content } = ctx;
  const q = t.helps ? personOf(world, t.helps) : undefined;
  if (!q) return;
  const line = (g['castLine'] as number) || t.cite;
  for (const k of alive(world))
    if (k.id !== p.id && kinOf(world, k, q.id) && grown(world, content, k))
      addMemory(ctx, k.id, content.gift.seen.healedKin, line, p.id);
}

/** A mind turned is feared as meddling by all who see it, whatever their people, once a season
 * each like any spell seen (V-375 q3). */
function meddled(ctx: SystemContext, g: EntityRow, p: EntityRow, t: Target, seers: EntityRow[]) {
  if (!t.meddles) return;
  const why = (g['castLine'] as number) || t.cite;
  for (const q of seers) addMemory(ctx, q.id, ctx.content.gift.cast.daily.meddle, why, p.id);
}

/** After a cast: those who saw it and have no tale of this Gifted's magic this season get one;
 * under Watch a spell seen outside the household is marked for the moot even with no new tale. */
export function seeCast(ctx: SystemContext, g: EntityRow, p: EntityRow, spell: string, t: Target) {
  const { world, content } = ctx;
  thankKin(ctx, g, p, t);
  const season = seasonOf(world, content);
  const told = seersOf(g);
  const all = seenBy(world, content, p);
  const outside = breaksWatch(ctx, p, t, all);
  const seers = all.filter((q) => told.get(q.id) !== season);
  meddled(ctx, g, p, t, seers);
  if (!seers.length) {
    if (outside) g['outsideLine'] = (g['castLine'] as number) || t.cite;
    return;
  }
  const s = content.gift.seen;
  const helped = seers.find((q) => q.id === t.helps);
  const name = content.abilities.find((a) => a.id === spell)?.name ?? spell;
  const line = ctx.emit('gift.seen', {
    causes: [t.cite].filter((l) => l > 0),
    actors: [p.id, ...seers.map((q) => q.id)],
    data: {
      ...{ name: p['name'] as string, spell: name.toLowerCase(), helps: helped?.id ?? 0 },
      seers: list(seers.map((q) => q['name'] as string)),
      outside: outside ? (s.words['outside'] ?? '').replace('{their}', pronouns(p).their) : '',
      helped: helped ? (s.words['helped'] ?? '').replace('{who}', helped['name'] as string) : '',
    },
  });
  for (const q of seers) {
    told.set(q.id, season);
    const mem = s.memories[viewOf(content, q) ?? ''];
    if (mem && q.id !== helped?.id) addMemory(ctx, q.id, mem, line, p.id);
  }
  // Only this season's seers are kept: older ones may be told again.
  g['seers'] = [...told]
    .filter(([, n]) => n === season)
    .map(([k, n]) => `${k}=${n}`)
    .join('|');
  if (outside) g['outsideLine'] = line;
}

/** What each living person makes of `id`'s magic from the tales of it they hold (gift.json
 * `sheet.tales`): seen 2 steps, heard 1, twice for the devout, one less for each they were helped
 * by, at most `most`; by their people's view. */
export function viewsOf(
  world: WorldState,
  content: EngineContent,
  id: number,
): Map<number, { view: View; strength: number }> {
  const tales = new Set([...content.gift.sheet.tales, ...content.gift.seen.claims]);
  const stories = new Map(
    tableOf(world, 'story')
      .filter((s) => s['about'] === id && tales.has(s['tale'] as string))
      .map((s) => [s.id, JSON.parse(String(s['words'] || '{}')) as Record<string, unknown>]),
  );
  const sum = new Map<number, number>();
  for (const t of tableOf(world, 'tale')) {
    const words = stories.get(t['story'] as number);
    if (!words) continue;
    const who = t['person'] as number;
    const by = (t['teller'] ? 1 : 2) - (words['helps'] === who ? 1 : 0);
    sum.set(who, (sum.get(who) ?? 0) + by);
  }
  const out = new Map<number, { view: View; strength: number }>();
  const s = content.gift.seen;
  const devout = new Set(
    tableOf(world, 'trait')
      .filter((t) => t['trait'] === s.devout)
      .map((t) => t['person'] as number),
  );
  const people = new Map(tableOf(world, 'person').map((x) => [x.id, x]));
  for (const [who, n] of sum) {
    const q = people.get(who);
    const view = q && q['status'] === 'alive' && q.id !== id ? viewOf(content, q) : undefined;
    if (!view || n <= 0) continue;
    out.set(who, { view, strength: Math.min(s.most, devout.has(who) ? n * 2 : n) });
  }
  return out;
}

/** Those who fear `id` as a witch from a spell or sign of theirs seen or heard of. */
export function fearsOf(world: WorldState, content: EngineContent, id: number): number[] {
  return [...viewsOf(world, content, id)]
    .filter(([, v]) => v.view === 'fear' && v.strength >= content.gift.seen.fear)
    .map(([who]) => who);
}
