// The big work table (6U Slice 7, V-288): each great work the valley chose, from the moot that
// chose it to its finish or its ruin.
import type { EngineContent, EntityRow, WorkKindDef, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const BIGWORK_TABLES: Schemas = {
  /** A big work: its kind (works.json), name, the lean or trouble it answers (`cause`, words in
   * `why`); state `chosen` (no ground yet), `building`, `done`, `ruin` or `dropped`; the stage building
   * (index into `stages`), its part and the last stage's (`part`, `last`); its footprint (`x`, `y`, `w`, `h`, 0 until sited) and a site sent
   * back (`sx`, `sy`, `sw`, `sh`; `sent` 1 once); `voices` those who spoke for it; `laid` the tick
   * a part was last laid (or it was sited); `built` its parts standing at the last look; the
   * chosen, sited, last stage, warning and end lines; `tried` the tick ground was last looked
   * for; `at` the tick it was finished, ruined or dropped. */
  bigwork: {
    ...{ kind: 'text', name: 'text', cause: 'text', why: 'text', state: 'text', stage: 'count' },
    ...{ part: 'text', last: 'text' },
    ...{ x: 'int', y: 'int', w: 'count', h: 'count', sx: 'int', sy: 'int', sw: 'count' },
    ...{ sh: 'count', sent: 'count', voices: 'ints', laid: 'int', built: 'count', tried: 'int' },
    ...{ line: 'event', sited: 'event', staged: 'event', warned: 'event', ended: 'event' },
    at: 'int',
    /** A turned river's course (turn.ts, 6F Slice 7): the new bed, the dam, the sluices, the
     * stretch to lie still as a pond. */
    ...{ bed: 'ints', dam: 'ints', gate: 'ints', pond: 'ints' },
  },
};

export const worksOf = (world: WorldState): EntityRow[] => world.entities['bigwork'] ?? [];

/** The work choosing or building now, if any. */
export const liveWork = (world: WorldState): EntityRow | undefined =>
  worksOf(world).find((w) => w['state'] === 'chosen' || w['state'] === 'building');

export const workDef = (content: EngineContent, kind: string): WorkKindDef | undefined =>
  content.works.kinds.find((k) => k.id === kind);

/** The stages of a kind: its own (the turned river's), else the works'. */
export const stagesOf = (content: EngineContent, kind: string) =>
  workDef(content, kind)?.stages ?? content.works.stages;

/** The footprint of a sited work. */
export const rectOfWork = (w: EntityRow) => ({
  x: w['x'] as number,
  y: w['y'] as number,
  w: w['w'] as number,
  h: w['h'] as number,
});
