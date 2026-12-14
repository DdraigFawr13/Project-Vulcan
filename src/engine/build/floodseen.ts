// The flood line on the map (6F Slice 8, V-306 q3): the highest flood a living grown-up
// remembers (floodline.ts), how many living grown-ups saw it, and the edge of the ground under its
// line, the same ground siting keeps homes off. When the last of them dies the line goes, with no
// special case. Reads only.
import { WATER, type EngineContent, type WorldState } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { corridorOf } from '../weather/index.ts';
import { rememberedFlood } from './floodline.ts';
import type { FloodNote } from './way.ts';

/** The highest remembered flood and how many living grown-ups hold its memory, else undefined. */
export function floodWitnesses(
  world: WorldState,
  content: EngineContent,
): { note: FloodNote; count: number } | undefined {
  const note = rememberedFlood(world, content);
  if (!note) return undefined;
  const id = content.seasons.living.memory;
  const holders = new Set<number>();
  for (const m of world.entities['memory'] ?? [])
    if (m['memory'] === id && m['line'] === note.line) holders.add(m['person'] as number);
  let count = 0;
  for (const p of world.entities['person'] ?? [])
    if (holders.has(p.id) && p['status'] === 'alive' && grown(world, content, p)) count += 1;
  return { note, count };
}

/** The tiles on the edge of the ground under a flood `over` cm above the banks, each with the
 * sides (1 north, 2 east, 4 south, 8 west) that face dry ground above it. */
export function floodEdge(
  world: WorldState,
  content: EngineContent,
  over: number,
): { i: number; sides: number }[] {
  const map = world.map;
  const corridor = corridorOf(content, map);
  const w = map.width;
  const under = (j: number): boolean => {
    const o = corridor.over[j]!;
    return (o >= 0 && o < over) || WATER[map.water[j]!] !== '';
  };
  const out: { i: number; sides: number }[] = [];
  for (const i of corridor.tiles) {
    const o = corridor.over[i]!;
    if (o < 0 || o >= over) continue;
    const x = i % w;
    let sides = 0;
    if (i - w >= 0 && !under(i - w)) sides |= 1;
    if (x < w - 1 && !under(i + 1)) sides |= 2;
    if (i + w < map.height * w && !under(i + w)) sides |= 4;
    if (x > 0 && !under(i - 1)) sides |= 8;
    if (sides) out.push({ i, sides });
  }
  return out;
}
