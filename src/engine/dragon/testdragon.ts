// Test mode only (V-041: a direct order, refused outside test mode): a dragon flown in now, for the
// screens' check, since a real one takes a valley in range and its second autumn. A valley with none
// gets one of `temper`.
import type { EventData } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { NOWHERE } from './book.ts';
import { dragonOf } from './tables.ts';
import { flyIn } from './visit.ts';

export function showDragon(ctx: SystemContext, data: Readonly<EventData>, line: number): void {
  const { world, content } = ctx;
  if (!dragonOf(world)) {
    const temper = String(data['temper'] ?? 'greedy');
    if (!content.dragon.ways[temper]) return;
    const epithet = temper.replace(/^./, (c) => c.toUpperCase());
    addEntity(world, 'dragon', {
      ...{ name: `Eurwen the ${epithet}`, temper, lair: "Eurwen's Barrow", days: 4 },
      ...{ dir: 'north-west', near: line, told: '', dies: Number.MAX_SAFE_INTEGER, wakes: 0 },
      ...{ sleeps: Number.MAX_SAFE_INTEGER, state: 'away', next: 0, ...NOWHERE },
      ...{ passed: 1, visits: 0, last: line },
    });
  }
  const d = dragonOf(world)!;
  if (d['state'] !== 'away' && d['state'] !== 'asleep') return;
  flyIn(ctx, d);
  // Straight down: the flight in is half an hour of the check's time.
  Object.assign(d, { x: d['gx']!, y: d['gy']! });
}
