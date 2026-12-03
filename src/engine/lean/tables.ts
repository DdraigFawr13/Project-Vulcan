// The lean tables (6U Slice 3, V-276): each lean the valley's land opened, and its lakes' fish.
import type { EntityRow, LeanKindDef, EngineContent, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';

export const LEAN_TABLES: Schemas = {
  /** A lean: its kind; state `open`, `known`, `failing` or `gone` (`was` the state before it
   * failed); the opening line and the land counted then (`at`); the tally at the year's start
   * (`base`) and last year's (`last`); the tick its bar was passed (`due`, 0 none); the known,
   * failing and gone lines; `since` the tick of its last change; `low` a flock's first day under
   * its line or a lake's fished-out springs; `piece` its work place (furniture id); `asked` the
   * year the lord last asked for it; `got` the tally when its bar was passed; `tried` 1 once its
   * work place was first looked for. */
  lean: {
    ...{ kind: 'text', state: 'text', was: 'text', line: 'event', at: 'int', base: 'int' },
    ...{ last: 'int', due: 'int', known: 'event', fail: 'event', gone: 'event', since: 'int' },
    ...{ low: 'int', piece: 'entity', asked: 'int', got: 'int', tried: 'count' },
  },
  /** A lake (joined lake tiles): its tiles, the fish it holds full and now. */
  lake: { tiles: 'count', full: 'count', fish: 'count' },
};

export const leansOf = (world: WorldState): EntityRow[] => world.entities['lean'] ?? [];

export const leanRow = (world: WorldState, kind: string): EntityRow | undefined =>
  leansOf(world).find((r) => r['kind'] === kind);

export const lakesOf = (world: WorldState): EntityRow[] => world.entities['lake'] ?? [];

export const leanDef = (content: EngineContent, kind: string): LeanKindDef | undefined =>
  content.leans.kinds.find((k) => k.id === kind);

/** The leans held now (open, known or failing), in the order they opened. */
export const heldLeans = (world: WorldState): EntityRow[] =>
  leansOf(world).filter((r) => r['state'] !== 'gone');

/** The leans the valley is known for. */
export const knownLeans = (world: WorldState): EntityRow[] =>
  leansOf(world).filter((r) => r['known'] && r['state'] !== 'gone' && r['state'] !== 'open');
