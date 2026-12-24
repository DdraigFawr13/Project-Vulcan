// A life told (Phase 8P Slice 6, V-420): each kept moment in a short past-tense sentence, one event
// once, and each season's weightiest in order. Reads the world and changes nothing.
import { cap, fillWords as fill } from '../annals/index.ts';
import {
  articlesAndCounts,
  clockAt,
  pronouns,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type MomentDef,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { personName, personOf, tableOf } from '../entity/index.ts';
import { recordOf } from '../log/index.ts';
import { townName } from '../town/index.ts';
import { lifeRow, ofValley } from './tables.ts';

/** One moment of a life: its sentence, the line it tells (for "why?"), when and how weighty. */
export interface Moment {
  line: number;
  tick: number;
  text: string;
  weight: number;
}

/** A season of a life: its weightiest moments in order, and how many it had in all. */
export interface LifeSeason {
  year: number;
  season: number;
  told: Moment[];
  all: number;
}

type Slots = Record<string, string | number | boolean>;

/** `template` filled from `slots`, with "a" made "an" where it should be. */
const say = (template: string, slots: Slots): string =>
  fill(
    articlesAndCounts(template, (k) => slots[k]),
    slots,
  );

/** The dark path row line `e` opened or ended. */
const pathBy = (world: WorldState, e: SimEvent): EntityRow | undefined =>
  tableOf(world, 'path').find((r) =>
    e.type === 'dark.opened'
      ? r['opened'] === e.id
      : r['person'] === e.actors[0] && r['path'] === e.data['path'] && r['ended'] === e.tick,
  );

/** What a dark path's opening or end reads as; a secret that ended untold says so. */
function darkSaid(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
  e: SimEvent,
): { opened?: string; ended?: string; end?: string } {
  const told = content.lives.dark[e.data['path'] as string];
  const row = pathBy(world, e);
  if (!told) return {};
  const { untold } = content.lives;
  if (e.type === 'dark.opened') {
    // Death or the road cut it short: the dark system closes such a path a day later.
    const cut =
      row && !row['known'] && !ofValley(p) && ['', 'died', 'gone'].includes(row['end'] as string);
    return {
      opened:
        cut && told.quiet.length > 0 ? `${told.opened.replace(/\.$/, '')}${untold}.` : told.opened,
    };
  }
  const end = (row?.['end'] as string | undefined) ?? '';
  // Opened while they were a child, it is not told at all (V-390).
  if (!((lifeRow(world, p.id)?.['lines'] ?? []) as number[]).includes(row?.['opened'] as number))
    return { ended: '', end };
  const quiet = row && !row['known'] && told.quiet.includes(end);
  return { ended: `${told.ends[end] ?? ''}${quiet ? untold : ''}.`, end };
}

interface Kept extends Moment {
  /** What `under` names it by: its event, and `event/end` for a dark path's end. */
  names: readonly string[];
  def: MomentDef;
}

/** Every kept moment of `p`, oldest first, each with its sentence. */
function keptOf(world: WorldState, content: EngineContent, p: EntityRow): Kept[] {
  const row = lifeRow(world, p.id);
  const own = pronouns(p);
  const defs = (row?.['defs'] ?? []) as number[];
  return ((row?.['lines'] ?? []) as number[]).flatMap((line, k) => {
    const e = recordOf(world, line);
    const def = content.lives.moments[defs[k]!];
    if (!e || !('data' in e) || !def) return [];
    const { end, ...dark } = e.type.startsWith('dark.') ? darkSaid(world, content, p, e) : {};
    const sex = personOf(world, e.actors[0])?.['sex'] === 'm' ? 'm' : 'f';
    const slots: Slots = { ...e.data, ...own, ...(def.rel ? { rel: def.rel[sex] } : {}) };
    const again = def.again && defs.indexOf(defs[k]!) < k;
    // A dark path's words are themselves a template, so they go in before the slots.
    const template = (again ? def.again! : def.say).replace(
      /\{(opened|ended)\}/,
      (_, s: 'opened' | 'ended') => {
        return dark[s] ?? '';
      },
    );
    const text = cap(say(template, slots).trim());
    if (!text) return [];
    const names = end ? [e.type, `${e.type}/${end}`] : [e.type];
    return [{ line, tick: e.tick, text, weight: def.weight, names, def }];
  });
}

/** The moments of a person's life, oldest first, each event told once (lives.json `under`). */
export function momentsOf(world: WorldState, content: EngineContent, person: number): Moment[] {
  const p = personOf(world, person);
  if (!p) return [];
  const all = keptOf(world, content, p);
  const near = content.lives.foldDays * TICKS_PER_DAY;
  const told = all.filter(
    (m) =>
      !all.some(
        (o) =>
          o !== m &&
          Math.abs(o.tick - m.tick) <= near &&
          o.names.some((n) => m.def.under?.includes(n)),
      ),
  );
  return told.map(({ line, tick, text, weight }) => ({ line, tick, text, weight }));
}

/** How they came to the valley, and the line of it. */
function openingOf(world: WorldState, content: EngineContent, p: EntityRow) {
  const { opening, when } = content.lives;
  const row = lifeRow(world, p.id);
  const line = ((row?.['came'] as number) || (p['bornLine'] as number) || p['arrived']) as number;
  const e = recordOf(world, line);
  const at = clockAt(e?.tick ?? 0, content.calendar);
  const race = content.races.find((r) => r.id === p['race'])?.name ?? (p['race'] as string);
  const kind = p['bornLine']
    ? opening.born
    : recordOf(world, p['left'] as number)?.type === 'family.left'
      ? opening.left
      : e?.type === 'people.arrived'
        ? opening.founder
        : p['master']
          ? opening.master
          : opening.came;
  const slots: Slots = {
    ...{ name: p['name'] as string, race: race.toLowerCase(), a: 'a' },
    ...{ home: (p['home'] as string) || 'far off', master: p['master'] as string },
    ...{ valley: townName(world, content) },
    ...{ mother: personName(world, p['mother']), father: personName(world, p['father']) },
    when: fill(when, { season: content.calendar.seasons[at.season] ?? '', year: at.year }),
  };
  if (/^[aeiou]/.test(slots['race'] as string)) slots['a'] = 'an';
  return { text: say(kind, slots), line };
}

/** The weightiest `most` of `moments` (a season's, a year's), in the order they fell, no sentence twice. */
export function weightiest(moments: readonly Moment[], most: number): Moment[] {
  const said = new Set<string>();
  return [...moments]
    .sort((a, b) => b.weight - a.weight || a.line - b.line)
    .filter((m) => !said.has(m.text) && said.add(m.text))
    .slice(0, most)
    .sort((a, b) => a.line - b.line);
}

/** A person's life in short: how they came, then season by season what happened to them. Nothing
 * when none is kept (a stranger, or one long gone whom the valley doesn't tell of). */
export function lifeStory(world: WorldState, content: EngineContent, person: number) {
  const p = personOf(world, person);
  if (!p || !lifeRow(world, person)) return undefined;
  const moments = momentsOf(world, content, person);
  const seasons = new Map<string, { year: number; season: number; of: Moment[] }>();
  for (const m of moments) {
    const { year, season } = clockAt(m.tick, content.calendar);
    const key = `${year}/${season}`;
    if (!seasons.has(key)) seasons.set(key, { year, season, of: [] });
    seasons.get(key)!.of.push(m);
  }
  return {
    opening: openingOf(world, content, p),
    seasons: [...seasons.values()].map(({ year, season, of }): LifeSeason => ({
      ...{ year, season, all: of.length },
      told: weightiest(of, content.lives.perSeason),
    })),
    count: moments.length,
  };
}
