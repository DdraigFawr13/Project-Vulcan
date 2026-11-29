// A death from a brawl (6E Slice 2, V-256 q5): a death that cites a wound from a brawl is heard
// as a brawl. The dead one's grown kin remember the striker for life (defy `blows.killed`), the
// line says so, and the striker is charged for the moot as for a brawl (defy `charge`).
import { list, type EntityRow, type SimEvent } from '../core/index.ts';
import { charge } from '../defy/index.ts';
import { alive, kinOf, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { allLines, findEvent } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

const BRAWLS = new Set(['defy.brawled', 'tavern.brawled']);

/** The brawl line behind the wound `dead` died of, if any. */
function brawlOf(ctx: SystemContext, e: SimEvent, dead: number): SimEvent | undefined {
  const lines = allLines(ctx.world);
  for (const c of e.causes) {
    const hurt = findEvent(lines, c);
    if (hurt?.type !== 'health.hurt') continue;
    for (const b of hurt.causes) {
      const brawl = findEvent(lines, b);
      if (brawl && BRAWLS.has(brawl.type) && brawl.actors.includes(dead)) return brawl;
    }
  }
  return undefined;
}

/** A new `health.died` line: if a brawl wound killed them, the kin and the moot hear of it. */
export function watchBlood(ctx: SystemContext, e: SimEvent): void {
  if (e.type !== 'health.died') return;
  const { world, content } = ctx;
  const dead = e.actors[0] ?? 0;
  const brawl = brawlOf(ctx, e, dead);
  const striker = personOf(
    world,
    brawl?.actors.find((a) => a !== dead),
  );
  const d = personOf(world, dead);
  if (!brawl || !striker || !d || striker['status'] !== 'alive') return;
  const kin: EntityRow[] = alive(world)
    .filter((x) => x.id !== striker.id && kinOf(world, x, dead) && grown(world, content, x))
    .sort((a, b) => a.id - b.id);
  const line = ctx.emit('dark.blood', {
    causes: [e.id, brawl.id],
    actors: [dead, striker.id, ...kin.map((x) => x.id)],
    data: {
      name: d['name'] as string,
      other: striker['name'] as string,
      kin: kin.length ? list(kin.map((x) => x['name'] as string)) : 'the valley',
    },
  });
  for (const x of kin) addMemory(ctx, x.id, content.defy.blows.killed, line, striker.id);
  // Already charged for that brawl (caught at it): heard once.
  const charged = tableOf(world, 'crime').some(
    (r) => r['person'] === striker.id && r['deed'] === brawl.id,
  );
  if (!charged)
    charge(ctx, striker, 'brawled', { caught: line, deed: brawl.id }, kin, { victim: dead });
}
