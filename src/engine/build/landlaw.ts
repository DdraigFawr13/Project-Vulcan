// What the land law allows (6F Slice 4, V-291), and where ditches keep the ground wet. Both read
// other systems' tables as data (law rows, ditch rows), so build imports neither system.
import { type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';

export const LAND = 'land';

/** The land law's setting now: its row's (the custom set it on the first hour), else its start. */
export function landSetting(world: WorldState, content: EngineContent) {
  const def = content.laws.laws.find((l) => l.id === LAND);
  if (!def) return undefined;
  const row = (world.entities['law'] ?? []).find((r) => r['law'] === LAND);
  const id = (row?.['setting'] as string | undefined) ?? def.start;
  return { s: def.settings.find((x) => x.id === id)!, line: (row?.['line'] as number) ?? 0 };
}

/** Whether the land law allows `work` (a `works` entry: ditch, bank, leat…); with no land law,
 * everything is allowed. */
export function landAllows(world: WorldState, content: EngineContent, work: string): boolean {
  const at = landSetting(world, content);
  return !at || !at.s.works || at.s.works.includes(work);
}

export const ditchesOf = (world: WorldState): EntityRow[] => world.entities['ditch'] ?? [];

/** Whether a ditch's water runs: dug and not choked. */
export const ditchRuns = (d: EntityRow): boolean => d['state'] === 'dug' && !!d['fed'];

/** Whether surface tile `tile` lies within `ditch.near` tiles of a running ditch. */
export function byDitch(world: WorldState, content: EngineContent, tile: number): boolean {
  const ditches = ditchesOf(world);
  if (!ditches.length) return false;
  const w = world.map.width;
  const near = content.seasons.ditch.near;
  const [x, y] = [tile % w, Math.floor(tile / w)];
  for (const d of ditches) {
    if (d['kind'] !== 'ditch' || !ditchRuns(d)) continue;
    for (const i of d['tiles'] as number[])
      if (Math.abs((i % w) - x) + Math.abs(Math.floor(i / w) - y) <= near) return true;
  }
  return false;
}
