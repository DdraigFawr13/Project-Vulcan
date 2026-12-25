// Following one person (Phase 8P Slice 6, docs/SOMEONE_TO_FOLLOW.md): their life page, their quiet
// moments as news, their part of a recap, and whom the player might follow. Who is followed is a
// setting of the page: it is held here, never in the world, and changes nothing in it (V-041).
import { content } from '../content/index.ts';
import {
  lifeStory,
  momentsOf,
  mostToTell,
  nextAfter,
  personOf,
  recordOf,
  tableOf,
  weightiest,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LifeView, NextView } from './protocol-lives.ts';
import type { RecapView } from './protocol-time.ts';
import type { LedgerLine } from './protocol.ts';
import { clockView } from './views.ts';

type LineOf = (e: SimEvent | Stub) => LedgerLine;

const seasonOf = (n: number): string => {
  const name = content.calendar.seasons[n] ?? '';
  return name.charAt(0).toUpperCase() + name.slice(1);
};

const HERE = new Set(['alive', 'away', 'outlaw']);

/** The life of person `id`; none for a stranger or someone long gone whom nobody tells of. */
export function lifeView(world: WorldState, id: number): LifeView | undefined {
  const p = personOf(world, id);
  const life = lifeStory(world, content, id);
  if (!p || !life) return undefined;
  let year = 0;
  const seasons = life.seasons.map((s) => {
    const title = s.year === year ? seasonOf(s.season) : `${seasonOf(s.season)}, year ${s.year}`;
    year = s.year;
    const told = s.told.map(({ tick, text, line }) => {
      const c = clockView(tick);
      return { day: `${c.day} ${c.monthName}`, text, why: line };
    });
    return { title, told };
  });
  return {
    ...{ person: id, name: p['name'] as string, sex: p['sex'] as string },
    opening: { text: life.opening.text, why: life.opening.line },
    seasons,
    ...(!HERE.has(p['status'] as string) && {
      next: nextAfter(world, content, id).map((n) => ({
        ...{ person: n.person, text: n.why, why: n.line },
      })),
    }),
  };
}

/** What recap `a` says of `person` first: the weightiest of its season's or year's moments. */
function partOf(
  world: WorldState,
  a: EntityRow,
  person: number,
  line: LineOf,
): RecapView['sections'] {
  const told = momentsOf(world, content, person).filter((m) => {
    const at = clockView(m.tick);
    if (at.year !== a['year']) return false;
    return a['kind'] === 'year' || at.season === content.calendar.seasons[a['season'] as number];
  });
  if (!told.length) return [];
  const sentences = weightiest(told, content.lives.perSeason).map((m) => {
    const e = recordOf(world, m.line);
    return { text: m.text, lines: e ? [line(e)] : [] };
  });
  return [{ id: 'followed', head: personOf(world, person)!['name'] as string, sentences }];
}

/** Up to three people the most has happened to, each with their weightiest moment. */
function suggestions(world: WorldState): NextView[] {
  return mostToTell(world, content).flatMap(({ person, moments }) => {
    const [m] = weightiest(moments, 1);
    return m ? [{ person, text: m.text, why: m.line }] : [];
  });
}

/** What the page is told about whoever it follows. */
export function followFeed() {
  let person: number | undefined;
  /** The newest line of their life the page has had, and how many lines it held then; none until
   * the first look, which is not news. */
  let seen: { line: number; count: number } | undefined;
  /** The first send was made: a loaded valley's old recaps, which stay as they were read. */
  let begun = false;
  return {
    /** The page follows `id` now, or nobody. */
    follow(id: number | undefined): void {
      if (id !== person) seen = undefined;
      person = id;
    },
    /** A world began or loaded: the page says afresh whom it follows. */
    reset(): void {
      [person, seen, begun] = [undefined, undefined, false];
    },
    /** Moments of theirs since the last look that made no alert, or one that doesn't name them (a
     * wife's death), so the page knows it for their news. */
    next(world: WorldState, line: LineOf): { quiet: LedgerLine[] } | undefined {
      if (person === undefined) return undefined;
      const row = tableOf(world, 'life').find((r) => r['person'] === person);
      const count = ((row?.['lines'] ?? []) as number[]).length;
      if (seen?.count === count) return undefined;
      const had = seen?.line;
      const moments = momentsOf(world, content, person);
      seen = { count, line: moments.at(-1)?.line ?? had ?? 0 };
      if (had === undefined) return undefined;
      const fresh = moments.flatMap((m) => {
        const e = m.line > had ? recordOf(world, m.line) : undefined;
        const said = e && line(e);
        return said && !(said.notable && said.actors?.includes(person!))
          ? [{ ...said, of: person! }]
          : [];
      });
      return fresh.length ? { quiet: fresh } : undefined;
    },
    /** `recaps` as the page gets them: what became of the one followed first, or, with nobody
     * followed, whom to follow. Those a loaded valley came with stay as they are. */
    recaps(
      world: WorldState,
      recaps: RecapView[] | undefined,
      line: LineOf,
    ): RecapView[] | undefined {
      const old = !begun;
      begun = true;
      if (old || !recaps?.length) return recaps;
      if (person === undefined) {
        const suggest = suggestions(world);
        return recaps.map((r) => ({ ...r, ...(suggest.length && { suggest }) }));
      }
      const rows = new Map(tableOf(world, 'annal').map((a) => [a.id, a]));
      return recaps.map((r) => ({
        ...r,
        sections: [...partOf(world, rows.get(r.id)!, person!, line), ...r.sections],
      }));
    },
  };
}
