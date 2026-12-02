// The week's idle hours (6D Slice 3 part B, V-248): each minute a grown-up awake in their work
// hours counts a work minute this week (`moot.every` days), and one with nothing to do an idle
// minute too (a pastime counts as nothing to do here, V-267 q4). The moot reads the two (system state `idleMin`, `workMin`) for slack-season work.
import { today, type EntityRow } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { hoursOf } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';

/** Not working nor free, so not counted: asleep, lying hurt or sick, held, in the stocks. */
const RESTING = new Set(['sleep', 'hurt', 'sick', 'stocks', 'held']);

/** Counts `p`'s minute this week, a fresh count at each week's start. */
export function idleMinute(ctx: SystemContext, p: EntityRow, hour: number): void {
  const { world, content, state } = ctx;
  const week = Math.floor(today(world) / content.colony.moot.every) + 1;
  if (state['idleWeek'] !== week) Object.assign(state, { idleWeek: week, idleMin: 0, workMin: 0 });
  if (RESTING.has(p['doing'] as string) || !grown(world, content, p)) return;
  const h = hoursOf(world, content, p.id);
  if (hour < h.workFrom || hour >= h.workTo) return;
  state['workMin'] = (state['workMin'] ?? 0) + 1;
  // A pastime is still spare time (6U Slice 2, V-267 q4), so slack-season work still comes.
  if (p['doing'] === '' || p['doing'] === 'pastime') state['idleMin'] = (state['idleMin'] ?? 0) + 1;
}
