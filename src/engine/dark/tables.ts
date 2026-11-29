// The dark paths' table and its reads (6E Slice 1, V-250 to V-253): who walks which path, how
// far down, since when, and whether the valley knows.
import type { CallingDef, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const DARK_TABLES: Schemas = {
  /** A dark path walked: by whom (`path` a callings.json dark entry), the `stage` index reached
   * and the tick it was reached (`since`) with its line, the opening line and how it opened
   * (`history`, `luck`, `nudge`), the tick and line of the last feed, the line the valley came
   * to know it (0 while secret), the tick its sign was last seen, the tick a stash first stood
   * rich (0 for none), the tick and ending id it ended with (0 and '' while walked), and whom
   * its grudge is against (the opening's memory, 0 for none). Engine
   * entity `dark.ts` reads it as data. */
  path: {
    ...{ person: 'entity', path: 'text', stage: 'int', since: 'int', line: 'event' },
    ...{ opened: 'event', how: 'text', fed: 'int', feedLine: 'event', known: 'event' },
    ...{ seen: 'int', rich: 'int', ended: 'int', end: 'text', about: 'entity' },
  },
};

/** Every path row, walked or ended. */
export const pathsOf = (world: WorldState): EntityRow[] => world.entities['path'] ?? [];

/** The paths walked now. */
export const openPaths = (world: WorldState): EntityRow[] =>
  pathsOf(world).filter((r) => !r['ended']);

/** The dark entries of callings.json. */
export const darkDefs = (content: EngineContent): CallingDef[] =>
  content.callings.callings.filter((c) => c.kind === 'dark');

/** The entry a path row walks. */
export const defOf = (content: EngineContent, row: EntityRow): CallingDef =>
  darkDefs(content).find((c) => c.id === row['path'])!;

/** The state key of the tick a path's signs began a new round (a prophecy made): a `once` sign
 * is seen by each grown-up at most once a round, and a round also starts with each stage. */
export const roundKey = (row: EntityRow): string => `round#${row.id}`;

/** " Secret: nobody knows yet." while the valley does not know, for a line's `secret`. */
export const secretOf = (row: EntityRow | undefined): string =>
  row && row['known'] ? '' : ' Secret: nobody knows yet.';
