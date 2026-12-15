// The Gifted under the Strange ways law (P7 Slice 4, V-334 defaults). At each moot: under Watch, a
// Gifted whose spell was seen outside their household since they were last heard is warned, and
// cast out if seen so again within gift.json `seen.again` days; under Drive out, a Gifted feared
// by half the other grown-ups or more (gift `fearsOf`) is cast out. Under Welcome nothing is
// heard. A child is never heard: nothing touches a Gifted until `seen.graceYears` after they come
// of age (q5).
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { castOut, leavingOf } from '../defy/index.ts';
import { alive, personOf, tableOf } from '../entity/index.ts';
import { ageOf, grown } from '../family/index.ts';
import { fearsOf, isGifted, waysNow } from '../gift/index.ts';
import type { SystemContext } from '../sim/index.ts';

type Heard = 'warn' | 'again' | 'drive';

/** Whether `q`'s grace is over: grown, and `graceYears` past it. */
function graced(ctx: SystemContext, q: EntityRow): boolean {
  const { world, content } = ctx;
  const race = content.races.find((r) => r.id === q['race']);
  const of = (race?.maturityYears ?? 0) + content.gift.seen.graceYears;
  return grown(world, content, q) && ageOf(world, content, q) >= of;
}

/** What the law makes of Gifted `g` at this moot, if anything, and the line it hangs on. */
function hearingOf(
  ctx: SystemContext,
  g: EntityRow,
  q: EntityRow,
  m: EntityRow,
): { kind: Heard; cite: number; n: number; of: number } | undefined {
  const { world, content, state } = ctx;
  const s = content.gift.seen;
  const ways = waysNow(world, content);
  const seen = g['outsideLine'] as number;
  if (
    ways === s.watch &&
    seen > (state[`giftheard#${q.id}`] ?? 0) &&
    seen < (m['line'] as number)
  ) {
    const warned = state[`giftwarn#${q.id}`];
    const again = warned !== undefined && world.tick - warned < s.again * TICKS_PER_DAY;
    return { kind: again ? 'again' : 'warn', cite: seen, n: 0, of: 0 };
  }
  if (ways !== s.drive) return undefined;
  const others = alive(world).filter((x) => x.id !== q.id && grown(world, content, x)).length;
  const grownIds = new Set(
    alive(world)
      .filter((x) => grown(world, content, x))
      .map((x) => x.id),
  );
  const n = fearsOf(world, content, q.id).filter((id) => grownIds.has(id)).length;
  if (!others || n * 2 < others) return undefined;
  const cite = Math.max(g['signLine'] as number, g['castLine'] as number, seen);
  return { kind: 'drive', cite, n, of: others };
}

/** At a moot: each grown Gifted past their grace is heard if the law says so. */
export function giftedMoot(ctx: SystemContext, m: EntityRow): void {
  const { world, content, state } = ctx;
  const s = content.gift.seen;
  for (const g of tableOf(world, 'gift')) {
    if (!isGifted(content, g['tier'] as string)) continue;
    const q = personOf(world, g['person']);
    if (q?.['status'] !== 'alive' || !graced(ctx, q) || leavingOf(world, q.id)) continue;
    const h = hearingOf(ctx, g, q, m);
    if (!h) continue;
    const name = q['name'] as string;
    const then = s.heard[h.kind]
      .replace('{name}', name)
      .replace('{n}', String(h.n))
      .replace('{of}', String(h.of));
    const why = h.kind === 'drive' ? s.words['feared'] : s.words['castOutside'];
    const line = ctx.emit('dark.gifted', {
      causes: [h.cite, m['line'] as number].filter((c) => c > 0),
      actors: [q.id],
      data: { name, then, why: why ?? '', kind: h.kind, n: h.n, of: h.of },
    });
    state[`giftheard#${q.id}`] = line;
    if (h.kind === 'warn') state[`giftwarn#${q.id}`] = world.tick;
    else castOut(ctx, q, [undefined, undefined], line, s.act);
  }
}
