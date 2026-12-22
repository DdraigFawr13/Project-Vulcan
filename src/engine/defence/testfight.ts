// Test mode only (V-041: a direct order, refused outside test mode): a fight laid at once for the
// map's check (P8 Slice 3 part 4, V-378 q1), since a real one waits on a hungry pack by night.
// At the tapped tile the first two grown-ups stand, the pack's first wolf three tiles west of
// them; the third runs for the green, or for the first house when the tile is the green; and a
// wolf fight that drew blood two times is written a tile west. Nobody is hurt, no line but the
// order's.
import { addEntity, alive } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { greenOf, housesOf } from '../build/index.ts';
import { walkTo } from '../band/index.ts';
import { stopFor } from '../health/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { animalsOf, packOf } from '../wild/index.ts';

export function showFight(
  ctx: SystemContext,
  data: Readonly<Record<string, unknown>>,
  line: number,
): void {
  const { world, content } = ctx;
  const [a, b, c] = alive(world).filter((p) => grown(world, content, p));
  const wolf = animalsOf(world).find((x) => x['pack']);
  if (!a || !wolf) return;
  // Kept 3 tiles inside the map's edge, so the wolf and the runner stand on it.
  const { width, height } = world.map;
  const x = Math.min(width - 4, Math.max(3, Number(data['x'] ?? 0)));
  const y = Math.min(height - 4, Math.max(3, Number(data['y'] ?? 0)));
  // Each set down drops what they carried and their work, as a wound would.
  for (const p of [a, b, c]) if (p) stopFor(ctx, p, false);
  const still = { z: 0, path: [], stride: 0 };
  Object.assign(a, { ...still, x, y, doing: 'stand' });
  if (b) Object.assign(b, { ...still, x: x + 1, y, doing: 'stand' });
  Object.assign(wolf, { x: x - 3, y, z: 0, path: [], state: '' });
  const pack = packOf(world);
  if (pack) pack['hunger'] = 0;
  if (c) {
    const green = greenOf(world);
    const house = housesOf(world)[0];
    const to =
      green.x === x && green.y === y && house
        ? { x: house['x'] as number, y: house['y'] as number, z: 0 }
        : { ...green, z: 0 };
    Object.assign(c, { ...still, x: x + 2, y: y + 2, doing: 'flee' });
    walkTo(ctx, c, to);
  }
  addEntity(world, 'fight', {
    ...{ kind: 'wolf', x: x - 1, y, from: world.tick, to: world.tick, foe: wolf.id },
    ...{ sides: b ? [a.id, b.id] : [a.id], target: a.id, ended: 'fled', blood: 2, line },
  });
}
