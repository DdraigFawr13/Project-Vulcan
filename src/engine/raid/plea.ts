// The lord's own people (P8 Slice 5, V-381 q4): when raiders are of the lord's realm, the elder
// pleads at the reeve's next count of the store. With the lord's favour at `plea.favour` or more
// he forbids them, and that neighbour raids no more for `bar.years`; with it lower, nothing comes
// of it. Either way a line.
import type { EntityRow } from '../core/index.ts';
import { favourAt, lordName, lordRow, reeveRow } from '../lord/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { bar } from './come.ts';
import { speakerOf } from './siege.ts';
import { raidsOf } from './tables.ts';

/** At a `lord.counted` line: each raid of the lord's own not yet pleaded over is pleaded. */
export function plead(ctx: SystemContext, counted: number): void {
  const { world, content } = ctx;
  const lord = lordRow(world);
  const reeve = reeveRow(world);
  if (!lord || !reeve) return;
  const p = speakerOf(world, content);
  const open = raidsOf(world).filter((r) => r['own'] && !r['plea'] && r['line']);
  const heard = new Set<string>();
  for (const raid of open) {
    if (heard.has(raid['neighbour'] as string)) {
      raid['plea'] = raid['line'] as number;
      continue;
    }
    heard.add(raid['neighbour'] as string);
    one(ctx, raid, p, counted, favourAt(world, content) >= content.raids.plea.favour);
  }
}

function one(
  ctx: SystemContext,
  raid: EntityRow,
  p: EntityRow | undefined,
  counted: number,
  heard: boolean,
): void {
  const { world, content } = ctx;
  const w = content.raids.words;
  const lord = lordRow(world)!;
  const line = ctx.emit('raid.pleaded', {
    causes: [raid['line'] as number, counted],
    actors: p ? [p.id] : [],
    data: {
      ...{ elder: (p?.['name'] as string) ?? w['nobody']!, reeve: lord['reeve'] as string },
      ...{ neighbour: raid['neighbour'] as string, lord: lordName(lord) },
      outcome: heard ? w['plea.heard']! : w['plea.unheard']!,
    },
  });
  raid['plea'] = line;
  if (heard) bar(ctx, raid, w['plea.why']!, line);
}
