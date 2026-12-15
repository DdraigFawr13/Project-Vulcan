// The false Gifted's tricks (P7 Slice 4 part 3, V-334 q4). A stage with `trick` shows a grown-up
// (not kin) a trick once in `every` days, for `count` food (the quack's fee, dark `cure.ts`): to one
// whose people think magic no harm, a claimed gift (a dowsing rod, a sleight with fire); to one who
// fears it, a charm against witches. Each is a line and a tale (`false-gift`), which counts as the
// magic seen of them (gift.json `seen.claims`): the wary come to fear them and the hunt may fall on
// them. `dark.trick.fail` per cent a trick fails before the one who paid: exposed, and charged as a
// cheat. On the last stage, `dark.trick.wise` tricks to their name make them the valley's wise one.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { countOf } from '../calling/index.ts';
import { charge } from '../defy/index.ts';
import { alive, darkActs, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { viewOf } from '../gift/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { feeFrom, takeFee } from './cure.ts';
import { endPath } from './end.ts';
import { defOf, openPaths, secretOf } from './tables.ts';

/** Who `p` shows a trick to today: a grown-up, not kin, with food to pay, in turn by the day. */
function clientFor(ctx: SystemContext, p: EntityRow) {
  const { world, content } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const all = alive(world)
    .filter((x) => x.id !== p.id && grown(world, content, x) && !kinOf(world, p, x.id))
    .sort((a, b) => a.id - b.id);
  for (let k = 0; k < all.length; k++) {
    const q = all[(day + k) % all.length]!;
    const from = feeFrom(ctx, q);
    if (from) return { q, from };
  }
  return undefined;
}

/** On the last stage with `dark.trick.wise` tricks: taken for a wise one for life. */
function wise(ctx: SystemContext, row: EntityRow, p: EntityRow): boolean {
  const def = defOf(ctx.content, row);
  if (!def.ends?.['wise'] || (row['stage'] as number) < def.stages.length - 1) return false;
  const { n, last } = countOf(ctx.state, 'dark.trick', 0, p.id);
  if (n < ctx.content.callings.dark.trick.wise) return false;
  endPath(ctx, row, 'wise', last, `${n} tricks to their name`);
  return true;
}

/** One trick for `q`, paid from `from`; a failed one exposes `p`. */
function trickFor(ctx: SystemContext, row: EntityRow, p: EntityRow, q: EntityRow, from: EntityRow) {
  const { world, content } = ctx;
  const t = content.callings.dark.trick;
  const act = darkActs(world, content, p.id).trick!;
  const fears = viewOf(content, q) === 'fear';
  const words = fears ? t.charms : t.claims;
  const what = words[(p.id + q.id + world.tick) % words.length]!;
  const food = (content.items.find((d) => d.id === from['kind'])?.name ?? '').toLowerCase();
  const { n, laid } = takeFee(ctx, p, from, act.count);
  if (!n) return;
  const line = ctx.emit('dark.trick', {
    causes: [row['line'] as number].filter((l) => l > 0),
    actors: [p.id, q.id],
    data: {
      name: p['name'] as string,
      other: q['name'] as string,
      what,
      fee: `${n} ${food}`,
      secret: secretOf(row),
    },
  });
  if (laid) laid['made'] = line;
  ctx.state[`trick@${p.id}`] = world.tick;
  if (ctx.rng().int(100) >= t.fail || !defOf(content, row).ends?.['exposed']) return;
  endPath(ctx, row, 'exposed', line, t.failed.replace('{name}', q['name'] as string));
  charge(ctx, p, 'cheated', { caught: line, deed: line }, [q], { count: n });
}

/** Daily: each false Gifted due a trick shows one. */
export function tricks(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  for (const row of openPaths(world)) {
    const p = personOf(world, row['person'])!;
    const act = darkActs(world, content, p.id).trick;
    if (!act || p['status'] !== 'alive' || wise(ctx, row, p)) continue;
    if (world.tick - (state[`trick@${p.id}`] ?? -Infinity) < act.every * TICKS_PER_DAY) continue;
    const c = clientFor(ctx, p);
    if (c) trickFor(ctx, row, p, c.q, c.from);
  }
}
