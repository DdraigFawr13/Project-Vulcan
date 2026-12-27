// The hunter goes out to meet it (V-439 q4, q5): `meet` minutes after it lands, on the valley's own
// ground, by the fight of rounds (herding `fightRaiders`). Whoever keeps arms and is near weighs
// standing beside them; nobody else is counted. Its scales turn many blows, and it loses heart to
// wounds, not to numbers. Hurt, it stays away for years; killed, which is rare, it is gone for good
// and some of its hoard is the valley's. When it wins, the valley may still pay it.
import { cheb, type EntityRow } from '../core/index.ts';
import { layAround, spotOf } from '../band/index.ts';
import { alive } from '../entity/index.ts';
import { inMilitia } from '../defence/index.ts';
import { fightRaiders } from '../herding/index.ts';
import { addMemory } from '../needs/index.ts';
import { goodsWords } from '../raid/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { bookNext } from './book.ts';
import { hunterReady, lose } from './bounty.ts';
import { bountyNow, fill } from './tables.ts';
import { goHome, waitOn } from './visit.ts';

/** They meet, a round a minute; how it went decides the rest of the visit. */
export function meet(ctx: SystemContext, d: EntityRow): void {
  const { world, content } = ctx;
  const f = content.dragon.fight;
  const at = { x: d['x'] as number, y: d['y'] as number, z: 0 };
  const hunter = hunterReady(ctx);
  const near = alive(world).filter(
    (p) =>
      p.id !== hunter?.id &&
      p['z'] === 0 &&
      cheb(spotOf(p), at) <= f.near &&
      inMilitia(world, content, p),
  );
  if (!hunter) return stays(ctx, d);
  const fought = fightRaiders(
    ctx,
    ctx.rng(),
    {
      ...{ neighbour: '', raiders: [d], weapon: f.weapon, strike: f.strike, at },
      ...{ cause: d['came'] as number, sworn: hunter.id },
      foe: {
        ...{ event: 'dragon.fought', kind: 'dragon', words: content.dragon.words },
        ...{ counts: f.counts, tough: f.tough, harm: content.dragon.words['harm']! },
        scales: { hide: f.hide, kills: f.kills },
      },
    },
    [hunter, ...near],
  );
  if (fought.ended === 'on') return;
  if (fought.ended === 'none') return stays(ctx, d);
  d['last'] = fought.line;
  if (d['state'] === 'dead') return killed(ctx, d, at);
  // Out of the fight on its wounds alone, it can still fly.
  if (d['state'] === 'down') return hurt(ctx, d);
  if (fought.ended === 'won') {
    const name = hunter['name'] as string;
    lose(ctx, bountyNow(world)!, fill(content.dragon.words['back.lost']!, { hunter: name }));
    return stays(ctx, d);
  }
  if (!fought.hurt.get(d.id)) return drivenOff(ctx, d);
  hurt(ctx, d);
}

/** It holds the field: now the valley may answer it, as if no hunter had come. */
function stays(ctx: SystemContext, d: EntityRow): void {
  const line = ctx.emit('dragon.stays', {
    causes: [d['last'] as number],
    data: { name: d['name'] as string, ask: '1' },
  });
  waitOn(ctx, d, line);
}

/** Wounded, it goes home to mend for years; the price is the hunter's. */
function hurt(ctx: SystemContext, d: EntityRow): void {
  d['last'] = ctx.emit('dragon.hurt', {
    causes: [d['last'] as number],
    data: { name: d['name'] as string, lair: d['lair'] as string },
  });
  bountyNow(ctx.world)!['state'] = 'won';
  bookNext(ctx, d, 'hurt');
  goHome(d);
}

/** Magic turned it without a wound: it leaves with nothing, and nobody has earned the price. */
function drivenOff(ctx: SystemContext, d: EntityRow): void {
  lose(ctx, bountyNow(ctx.world)!, ctx.content.dragon.words['back.off']!);
  bookNext(ctx, d, 'unpaid');
  goHome(d);
}

/** Dead: no other takes its place. A few fine things of its hoard and a tale come to the valley. */
function killed(ctx: SystemContext, d: EntityRow, at: { x: number; y: number; z: number }): void {
  const { world, content } = ctx;
  const { hoard, memories } = content.dragon;
  const line = ctx.emit('dragon.killed', {
    causes: [d['last'] as number],
    data: {
      ...{ name: d['name'] as string, lair: d['lair'] as string },
      goods: goodsWords(
        content,
        hoard.map((h) => [h.item, h.count]),
      ),
    },
  });
  for (const h of hoard) layAround(ctx, h.item, h.count, at, line);
  for (const p of alive(world)) addMemory(ctx, p.id, memories.slain, line, 0);
  bountyNow(world)!['state'] = 'won';
  Object.assign(d, { state: 'dead', last: line, ask: 0, act: 0 });
}
