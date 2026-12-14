// The river's corridor (6F Slice 1, V-275): the dry tiles within `river.reach` steps of the river,
// side to side, each with the height its water must stand over the banks to reach it: 100 cm for
// each whole metre it rises over the river tile it was reached from, plus `river.spread` cm for
// each step out (the map keeps whole metres, so the flats are read as rising gently away from the
// water). Worked out once a map from its elevation and water and never saved; worked out anew when
// the river moves (6F Slice 7, `forgetCorridor`).
import { WATER, type EngineContent, type MapState } from '../core/index.ts';
import { raiseChunk } from '../map/index.ts';

const RIVER = WATER.indexOf('river');

export interface Corridor {
  /** The river's own tiles. */
  river: Int32Array;
  /** The corridor's dry tiles, nearest the river first. */
  tiles: Int32Array;
  /** Per map tile: cm over the banks the river must stand to reach it, or -1 off the corridor. */
  over: Int32Array;
}

const corridors = new WeakMap<MapState, Corridor>();

export const sides = (w: number, h: number, i: number): number[] => {
  const x = i % w;
  return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w < w * h ? i + w : -1].filter(
    (j) => j >= 0,
  );
};

/** The corridor of `map`'s river (cached per map). */
export function corridorOf(content: EngineContent, map: MapState): Corridor {
  const cached = corridors.get(map);
  if (cached) return cached;
  const { reach, spread } = content.seasons.river;
  const n = map.width * map.height;
  const over = new Int32Array(n).fill(-1);
  const step = new Int16Array(n);
  const ref = new Int16Array(n);
  const river: number[] = [];
  for (let i = 0; i < n; i += 1)
    if (map.water[i] === RIVER) {
      river.push(i);
      ref[i] = map.elevation[i]!;
    }
  const queue = [...river];
  const tiles: number[] = [];
  for (let k = 0; k < queue.length; k += 1) {
    const i = queue[k]!;
    if (map.water[i] !== RIVER && step[i]! >= reach) continue;
    for (const j of sides(map.width, map.height, i)) {
      if (map.water[j] || over[j]! >= 0) continue;
      step[j] = step[i]! + 1;
      ref[j] = ref[i]!;
      over[j] = 100 * Math.max(0, map.elevation[j]! - ref[j]!) + spread * step[j]!;
      tiles.push(j);
      queue.push(j);
    }
  }
  const corridor = { river: Int32Array.from(river), tiles: Int32Array.from(tiles), over };
  corridors.set(map, corridor);
  return corridor;
}

/** The river has moved under `line`: the corridor is worked out anew, and flood water standing on
 * ground the old one held and the new does not drains at once (nothing would count it down); each
 * tile left dry cites `line` (V-318). */
export function forgetCorridor(
  content: EngineContent,
  map: MapState,
  old: Corridor,
  line: number,
): void {
  corridors.delete(map);
  const now = corridorOf(content, map);
  for (const i of old.tiles)
    if (now.over[i]! < 0 && !map.water[i] && map.wet[i]) {
      map.wet[i] = 0;
      map.tileCauses[i] = line;
      raiseChunk(map, i % map.width, Math.floor(i / map.width));
    }
}

/** The corridor tiles under water when the river stands `above` cm over its banks: those whose
 * `over` is under it and that are joined to the river side to side by such tiles. A tile in
 * `held` (a flood bank's, 6F Slice 3) holding to `above` or more keeps the water out. */
export function underWater(
  map: MapState,
  corridor: Corridor,
  above: number,
  held: ReadonlyMap<number, number> = new Map(),
): number[] {
  const { over, river } = corridor;
  const seen = new Uint8Array(map.width * map.height);
  const wet: number[] = [];
  const queue = Array.from(river);
  for (let k = 0; k < queue.length; k += 1)
    for (const j of sides(map.width, map.height, queue[k]!)) {
      if (seen[j] || over[j]! < 0 || over[j]! >= above || (held.get(j) ?? -1) >= above) continue;
      seen[j] = 1;
      wet.push(j);
      queue.push(j);
    }
  return wet;
}
