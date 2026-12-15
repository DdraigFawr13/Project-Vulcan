// The grave-robber's end by law (6E Slice 7, V-327): once the dead law burns the dead or raises
// cairns over them, nothing new is buried with goods to dig for, and the path ends `law`.
import type { CallingDef, EntityRow } from '../core/index.ts';
import { tableOf } from '../entity/index.ts';
import { settingOf } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath } from './end.ts';

/** Whether the path ends because the dead law is no longer Bury (its `law` end). */
export function laidOtherwise(ctx: SystemContext, row: EntityRow, def: CallingDef): boolean {
  const { world, content } = ctx;
  if (!def.ends?.['law']) return false;
  const law = content.health.burial.law;
  const s = settingOf(world, content, law);
  if ((s.rite ?? 'bury') === 'bury') return false;
  const line =
    (tableOf(world, 'law').find((r) => r['law'] === law)?.['line'] as number) ||
    (row['line'] as number);
  endPath(ctx, row, 'law', line, `the dead law is ${(s.short ?? s.name).toLowerCase()}`);
  return true;
}
