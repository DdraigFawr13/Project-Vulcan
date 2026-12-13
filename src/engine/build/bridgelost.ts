// Bridges carried off (6F Slice 3, V-287 q4): when a flood tops `over` cm or more past the banks,
// each standing ford part of a kind in `seasons.living.lose` across the river goes at its
// `chance` (stream `bridges`): its parts come down with `build.bridgeLost` citing the flood, the
// timber goes downstream, and the ford's row goes, so the crossing is wanted again from the
// walks (fords.ts).
import { streamFor, WATER } from '../core/index.ts';
import { removeEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fordsOf, fordWords } from './fords.ts';
import { plansOf, takeDownPlan } from './plans.ts';

const RIVER = WATER.indexOf('river');

/** Metres with one decimal, from cm. */
const metres = (cm: number): string => `${Math.floor(cm / 100)}.${Math.floor((cm % 100) / 10)}`;

/** The flood line `top`, `over` cm past the banks, may carry off the river's bridges. */
export function loseBridges(ctx: SystemContext, top: number, over: number): void {
  const { world, content } = ctx;
  const map = world.map;
  const rng = streamFor(world, 'bridges');
  for (const f of [...fordsOf(world)]) {
    const kind = f['kind'] as string;
    const rule = content.seasons.living.lose.find((l) => l.part === kind);
    const tiles = f['tiles'] as number[];
    if (!rule || over < rule.over || !tiles.some((i) => map.water[i] === RIVER)) continue;
    const part = content.buildings.parts.findIndex((p) => p.id === kind) + 1;
    if (!tiles.some((i) => map.built[i] === part) || !rng.chance(rule.chance)) continue;
    const line = ctx.emit('build.bridgeLost', {
      causes: [top, ((f['laid'] || f['line']) as number) || 0].filter((l) => l > 0),
      data: { over: metres(over), what: fordWords(content, kind), water: 'river' },
    });
    const at = new Set(tiles);
    for (const p of [...plansOf(world)])
      if (p['part'] === kind && at.has((p['y'] as number) * map.width + (p['x'] as number)))
        takeDownPlan(ctx, p, line);
    removeEntity(world, 'ford', f.id);
  }
}
