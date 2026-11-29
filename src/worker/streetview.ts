// Street names on the map (6D Slice 8, V-260, mock-up q4 and q5): each named way's name at the
// middle tile of its way, along it, for the renderer to show at 1x or closer. Pure reads; the
// names are the town system's (town `streetsOf`).
import { roadsOf, streetsOf, type WorldState } from '../engine/index.ts';

/** Each named street: its name, the middle tile of its way, and whether it runs across. */
export function streetLabels(world: WorldState): {
  name: string;
  x: number;
  y: number;
  across: boolean;
}[] {
  const w = world.map.width;
  const roads = new Map(roadsOf(world).map((r) => [r.id, r]));
  return streetsOf(world).flatMap((s) => {
    const tiles = (roads.get(s['road'] as number)?.['tiles'] as number[] | undefined) ?? [];
    if (!tiles.length) return [];
    const xs = tiles.map((i) => i % w);
    const ys = tiles.map((i) => Math.floor(i / w));
    const across = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
    // The middle along the way's long side, whatever order its tiles were laid in.
    const along = (i: number): number => (across ? i % w : Math.floor(i / w));
    const mid = [...tiles].sort((a, b) => along(a) - along(b) || a - b)[
      Math.floor(tiles.length / 2)
    ]!;
    return [{ name: s['name'] as string, x: mid % w, y: Math.floor(mid / w), across }];
  });
}
