// The save record and its check. The worker builds a save from the running world and checks one
// before it replaces the running world, so a refused save never touches the game in progress.
import { type Schemas, tablesProblem, unpairYoung, type WorldState } from '../engine/index.ts';
import { fitsContent, isObject, stateShaped, type SaveContent } from './savecheck.ts';

/** Raised when a save's format version changes; older saves need not load before launch. */
export const SAVE_VERSION = 8;

/** One saved game (docs/ARCHITECTURE.md "Save"). The command log and ledger live in `state`;
 * `seed` and `tick` repeat `state`'s as a header readable without walking the world, and
 * `checkSave` requires the two to agree. */
export interface SaveFile {
  version: number;
  seed: string;
  /** New-game settings; none until worldgen options arrive in Phase 1. */
  params: Record<string, string | number>;
  contentHash: string;
  tick: number;
  state: WorldState;
}

/** The save of `world`. It holds the live world by reference: the caller posts it at once, and
 * posting copies it, so the page never holds the running world. */
export const saveOf = (world: WorldState, contentHash: string): SaveFile => ({
  version: SAVE_VERSION,
  seed: world.seed,
  params: {},
  contentHash,
  tick: world.tick,
  state: world,
});

/** Raised for a save from another format or other content, not a damaged one: the page says the
 * version changed only for these. */
export class OtherVersion extends Error {}

/**
 * Fields that rows were once made without, by table, at the value the game now starts them with.
 * Only these known gaps are mended; a row that lacks anything else is still refused.
 */
const MENDS: Readonly<Record<string, Readonly<Record<string, number | string | number[]>>>> = {
  // Lambs born before 2026-11-22.
  animal: { hurt: 0 },
  // The lord was copied without his last take's fields (6C Slice 4); 6C Slice 7 (V-240) added his
  // coming and the elder's plea, and the reeve's riding with him; 6D Slice 6 (V-258) the market right.
  lord: {
    ...{ tithed: 0, tookAt: 0, took: '', came: 0, plea: 0 },
    ...{ charter: '', chartered: 0, charterAt: 0, market: 0 },
  },
  reeve: { lord: 0, feast: 0, wait: 0, judged: 0, favourIn: 0 },
  // Rows made before 2026-12-22: a big work other than a turned river, a bard's first singing, an
  // outlaw camp with no deed yet, a called sky nobody has blamed, someone the fey still hold.
  bigwork: { bed: [], dam: [], gate: [], pond: [] },
  skill: { used: 0 },
  camp: { deeds: '' },
  skycall: { blamed: 0, eased: 0 },
  taken: { done: 0 },
  // Phase 8P Slice 4 (V-399): a village's ask's kind and tick, and the second visit it is owed.
  ask: { kind: '', at: 0 },
  regard: {
    ...{ owes: 0, how: '', what: '', why: '', comes: 0, refused: 0, refusal: 0, cold: 0 },
  },
};

/** Gives old rows the fields in `MENDS` they lack; the mended world plays on as it would have. */
function mendRows(world: WorldState): void {
  for (const [table, fields] of Object.entries(MENDS)) {
    const rows = world.entities[table];
    if (!Array.isArray(rows)) continue;
    for (const row of rows)
      if (row && typeof row === 'object')
        for (const [k, v] of Object.entries(fields))
          if (!(k in row)) row[k] = Array.isArray(v) ? [...v] : v;
  }
}

/**
 * Replaces a `made` no line can have on items and the spoilage counted from them. Before 2026-12-22
 * a find left by the fey and the goods of a raised worker were given the tick, far past the newest
 * line, and the save was refused. Those items cite the valley's beginning instead.
 */
function mendMade(world: WorldState): void {
  for (const table of ['item', 'spoilage']) {
    const rows = world.entities[table];
    if (!Array.isArray(rows)) continue;
    for (const row of rows)
      if (Number.isSafeInteger(row?.['made']) && (row['made'] as number) >= world.nextEventId)
        row['made'] = world.begunEvent;
  }
}

/** The world in `save`, or a throw naming why it cannot be loaded with this content. */
export function checkSave(
  save: unknown,
  contentHash: string,
  content: SaveContent,
  tables: Schemas,
): WorldState {
  if (!isObject(save) || !isObject(save['state'])) throw new Error('The save is damaged.');
  if (save['version'] !== SAVE_VERSION)
    throw new OtherVersion(
      `It was saved by another version of the game (save format ${String(save['version'])}, this game reads ${SAVE_VERSION}).`,
    );
  if (save['contentHash'] !== contentHash)
    throw new OtherVersion(
      `It was made with different game content (${String(save['contentHash'])} in the save, ${contentHash} here).`,
    );
  if (!stateShaped(save['state'], save)) throw new Error('The save is damaged.');
  const world = save['state'] as unknown as WorldState;
  // Deeper checks a matching content hash makes cheap (savecheck.ts).
  if (!fitsContent(world, content)) throw new Error('The save is damaged.');
  mendRows(world);
  mendMade(world);
  const tablesWrong = tablesProblem(world, tables);
  if (tablesWrong) throw new Error(`The save is damaged: ${tablesWrong}.`);
  unpairYoung(world, content);
  return world;
}
