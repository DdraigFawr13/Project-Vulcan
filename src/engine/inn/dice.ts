// Dice at the tavern (6E Slice 1, V-253): once an evening, a drinker with one of `dice.traits`
// throws at `dice.chance` per cent against the nearest other drinker; a gambler on the path
// throws every evening they drink. A `tavern.dice` line names the winner, both remember it, and
// a gambler staking `goods` (their stash) or `tools` (a tool they hold too) loses one to the
// winner. With nothing left to stake the loss is a debt: the winner holds it against them. A
// gambler sore at a loss (`sore` per cent) comes to blows. Only a drinker's own things are staked.
import { today, type EntityRow } from '../core/index.ts';
import { darkActs, far } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { toolsChanged } from '../goods/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { drinkersIn } from './evening.ts';
import { blows } from './rowdy.ts';
import { nightOf, tavernName } from './tables.ts';

/** The first of `p`'s own things a `dice` stake may take, or none. */
function stakeOf(
  ctx: SystemContext,
  p: EntityRow,
  dice: string | undefined,
): EntityRow | undefined {
  if (dice !== 'goods' && dice !== 'tools') return undefined;
  const states = dice === 'tools' ? ['hid', 'held'] : ['hid'];
  return (ctx.world.entities['item'] ?? [])
    .filter(
      (i) => i['holder'] === p.id && i['owner'] === p.id && states.includes(i['state'] as string),
    )
    .sort((a, b) => a.id - b.id)[0];
}

/** Whether `p` throws tonight: a gambler always, else a dice-loving drinker by chance. */
function throws(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (darkActs(world, content, p.id).dice) return true;
  const d = content.tavern.dice;
  const keen = (world.entities['trait'] ?? []).some(
    (t) => t['person'] === p.id && d.traits.includes(t['trait'] as string),
  );
  return keen && ctx.rng().int(100) < d.chance;
}

/** After this hour's cups: each drinker not yet at the dice tonight may throw. */
export function dice(ctx: SystemContext, drank: readonly EntityRow[]): void {
  const { world, state } = ctx;
  const day = today(world);
  for (const p of drank) {
    const key = `dice#${p.id}`;
    if (state[key] === day) continue;
    state[key] = day;
    if (!throws(ctx, p)) continue;
    const other = drinkersIn(ctx)
      .filter((q) => q.id !== p.id && grown(world, ctx.content, q) && state[`dice#${q.id}`] !== day)
      .sort((x, y) => far(p, x) - far(p, y) || x.id - y.id)[0];
    if (!other) continue;
    state[`dice#${other.id}`] = day;
    play(ctx, p, other);
  }
}

/** One game between `p` and `other` (the first throws). */
export function play(ctx: SystemContext, p: EntityRow, other: EntityRow): void {
  const { world, content } = ctx;
  const d = content.tavern.dice;
  // Only grown-ups throw (no child's things are staked, no child comes to blows).
  if (!grown(world, content, p) || !grown(world, content, other)) return;
  const [win, lose] = ctx.rng().int(100) < d.win ? [p, other] : [other, p];
  const acts = darkActs(world, content, lose.id);
  const item = stakeOf(ctx, lose, acts.dice);
  const owed = !!acts.dice && acts.dice !== 'cups' && !item;
  const stake = item
    ? `, and ${win['name'] as string} took ${content.items.find((i) => i.id === item['kind'])?.name ?? item['kind']} off them`
    : owed
      ? `, and ${lose['name'] as string} owes for it`
      : '';
  const line = ctx.emit('tavern.dice', {
    causes: [nightOf(world, p.id)?.['line'] as number].filter((l) => l > 0),
    actors: [win.id, lose.id],
    data: {
      name: win['name'] as string,
      other: lose['name'] as string,
      tavern: tavernName(world),
      stake,
    },
  });
  if (item) {
    // The winner pockets it where they stand, hidden as it was (or held, a tool).
    Object.assign(item, { holder: win.id, owner: win.id, x: win['x'], y: win['y'], z: win['z'] });
    toolsChanged(world);
  }
  addMemory(ctx, win.id, owed ? d.owed : d.won, line, lose.id);
  addMemory(ctx, lose.id, d.lost, line, win.id);
  if (acts.sore && ctx.rng().int(100) < acts.sore) blows(ctx, lose, win, [line]);
}
