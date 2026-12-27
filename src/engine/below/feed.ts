// The beasts met and fed (V-434 q2, q3): those mustered at the mine's mouth meet them as they come
// out, else those near when they reach what they came for weigh standing, as with raiders. Any
// deep wound finishes a small beast; a great one takes several. With nobody holding them back
// they take beasts from the fold or food from the store.
import { cheb, type CaveBeastDef, type EntityRow } from '../core/index.ts';
import { layAround, spotOf } from '../band/index.ts';
import { alive, removeEntity } from '../entity/index.ts';
import { boutOf, fightRaiders, type FoeKind } from '../herding/index.ts';
import type { Spot } from '../paths/index.ts';
import { driveOff, foodFrom, goodsWords, seersOf } from '../raid/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { beastDef, beastWords, cavebeastsOf, denOf } from './tables.ts';

/** The words of a fight with `n` of a beast, its own names and verbs filled in. */
function foeKind(ctx: SystemContext, def: CaveBeastDef, n: number, hurt: number): FoeKind {
  const names = beastWords(def, n);
  const fill = (t: string) => t.replace(/\{(\w+)\}/g, (s, k: string) => names[k] ?? s);
  const words = Object.fromEntries(
    Object.entries(ctx.content.below.words).map(([k, t]) => [k, fill(t)]),
  );
  return {
    ...{ event: 'below.fought', kind: 'below', words, counts: def.counts, tough: def.tough },
    hurt,
    harm: words['harm']!.replace(names['who']!, def.one),
  };
}

const outOf = (ctx: SystemContext, b: EntityRow): EntityRow[] =>
  cavebeastsOf(ctx.world, b).filter((x) => x['state'] === 'in');

/** Those near `at` weigh standing against the beasts; how it went, and who came and ran. */
function fight(ctx: SystemContext, b: EntityRow, at: Spot, folk: readonly EntityRow[]) {
  const d = denOf(ctx.world, b);
  const def = beastDef(ctx.content, d);
  const beasts = outOf(ctx, b);
  const fought = fightRaiders(
    ctx,
    ctx.rng(),
    {
      ...{ neighbour: '', raiders: beasts, weapon: def.weapon, strike: def.strike, at },
      ...{ cause: b['up'] as number, foe: foeKind(ctx, def, beasts.length, d['hurt'] as number) },
    },
    folk,
  );
  if (fought.ended === 'none' || fought.ended === 'on') return fought;
  b['fought'] = fought.line;
  b['off'] = fought.off;
  // One down is one dead: nobody tends a beast.
  const { party } = fought;
  const fallen = party.filter((x) => x['state'] !== 'in');
  for (const x of fallen) removeEntity(ctx.world, 'cavebeast', x.id);
  d['left'] = party.length - fallen.length;
  // A great beast goes back with its wounds, and is the weaker when it comes again.
  if (def.tough > 1) d['hurt'] = Math.max(0, ...party.map((x) => fought.hurt.get(x.id) ?? 0));
  if (!d['left']) killed(ctx, b, d, def, at, party.length);
  return fought;
}

/** The last of them is dead: what it leaves lies there, and the cave is empty. */
function killed(
  ctx: SystemContext,
  b: EntityRow,
  d: EntityRow,
  def: CaveBeastDef,
  at: Spot,
  n: number,
): void {
  const { content } = ctx;
  const goods = def.gives.map((g) => [g.item, g.count] as [string, number]);
  const gives = goods.length
    ? content.below.words['gives']!.replace('{goods}', goodsWords(content, goods))
    : '';
  const line = ctx.emit('below.killed', {
    causes: [b['fought'] as number],
    data: { ...beastWords(def, n), gives, level: d['z'] as number },
  });
  for (const [kind, count] of goods) layAround(ctx, kind, count, at, line);
  d['state'] = 'empty';
  Object.assign(b, { state: 'over', ended: 'killed' });
}

/** As the first comes near those waiting with arms where they come out, they meet there: `on` while
 * they fight, `broke` when the beasts go no farther. */
export function meet(ctx: SystemContext, b: EntityRow): 'on' | 'broke' | undefined {
  const near = ctx.content.below.meet;
  const mustered = (at: Spot) =>
    alive(ctx.world).filter((p) => p['doing'] === 'muster' && cheb(spotOf(p), at) <= near);
  // A fight begun goes on where it is, here or at what they came for (`there`).
  const on = outOf(ctx, b).flatMap((x) => boutOf(ctx.world, x.id) ?? [])[0];
  if (on) {
    const at = { x: on['x'] as number, y: on['y'] as number, z: 0 };
    return fightAt(ctx, b, at, b['there'] ? seersOf(ctx, at) : mustered(at));
  }
  const [mx, my] = b['dug'] ? [b['hx'], b['hy']] : [b['mx'], b['my']];
  const out = { x: mx as number, y: my as number, z: 0 };
  const lead = outOf(ctx, b).find((x) => x['z'] === 0 && cheb(spotOf(x), out) <= near);
  if (!lead) return undefined;
  const waiting = mustered(spotOf(lead));
  return waiting.length ? fightAt(ctx, b, spotOf(lead), waiting) : undefined;
}

/** A round of the one fight of this coming, and how it leaves them. */
function fightAt(ctx: SystemContext, b: EntityRow, at: Spot, folk: readonly EntityRow[]) {
  const fought = fight(ctx, b, at, folk);
  if (fought.ended === 'on') return 'on';
  if (fought.ended === 'none') return undefined;
  b['met'] = 1;
  return fought.ended === 'broke' ? 'broke' : undefined;
}

/** At what they came for: whoever is near may stand, if nobody has yet; unbroken they feed. True while
 * they fight. */
export function settle(ctx: SystemContext, b: EntityRow): boolean {
  const at = { x: b['x'] as number, y: b['y'] as number, z: 0 };
  const seers = seersOf(ctx, at);
  const fought = b['met'] ? undefined : fight(ctx, b, at, seers);
  if (fought?.ended === 'on') return true;
  if (fought?.ended === 'broke' || b['state'] === 'over') return false;
  feed(ctx, b, seers.length > 0, fought?.ended === 'none' ? fought.ran : '');
  return false;
}

/** What they take: beasts from the fold, or food when there are none or they eat none; those
 * magic drove off (`off`) take nothing. */
function feed(ctx: SystemContext, b: EntityRow, seen: boolean, ran: string): void {
  const { world, content } = ctx;
  const d = denOf(world, b);
  const def = beastDef(content, d);
  const n = d['left'] as number;
  const come = Math.max(0, n - (b['off'] as number));
  const share = Math.ceil((def.takes.beasts * come) / Math.max(1, n));
  const beasts = b['goal'] === 'fold' ? driveOff(ctx, share) : 0;
  const goods = beasts ? [] : foodFrom(ctx, def.takes.food * come);
  ctx.emit('below.fed', {
    causes: [(b['fought'] as number) || (b['up'] as number)],
    data: {
      ...beastWords(def, n),
      goods: goodsWords(content, goods, beasts),
      unseen: seen ? '' : content.below.words['unseen']!,
      ran: ran ? ` ${ran}.` : '',
    },
  });
}
