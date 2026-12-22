// The storyteller's odds (P8 Slice 4, V-380 q2 to q4): threats a year from the valley's people and
// wealth, times its temper, at most `pace.most`; none in the first year, none in a breather after
// a death or a quiet spell; defences cut the odds of the kinds they guard against. Pure reads.
import { TICKS_PER_DAY, type EngineContent, type ThreatKindDef } from '../core/index.ts';
import type { WorldState } from '../core/index.ts';
import { postsOf } from '../defence/index.ts';
import { alive } from '../entity/index.ts';
import { flocksOf, keptOf } from '../flock/index.ts';
import { itemDef, itemsOf, rackedCount } from '../goods/index.ts';
import { temperOf } from '../region/index.ts';

/** The storyteller's saved state (`world.systems.story`): ticks + 1 of the last quiet line, death
 * and threat drawn (0 for none), and the last line read. */
export const storyState = (world: WorldState): Record<string, number> =>
  world.systems['story'] ?? {};

/** The valley's wealth (V-380 "Wealth"): loose goods by their worth, and kept beasts. */
export function wealthOf(world: WorldState, content: EngineContent): number {
  const w = content.storyteller.wealth;
  let sum = 0;
  for (const i of itemsOf(world)) {
    const kind = i['kind'] as string;
    if (i['holder'] || w.skip.includes(kind)) continue;
    const each = w.items[kind] ?? w.goods[itemDef(content, kind)?.good ?? ''] ?? 0;
    sum += each * ((i['count'] as number) || 1);
  }
  const beasts = flocksOf(world).reduce((n, f) => n + keptOf(world, f).length, 0);
  return sum + beasts * w.beast;
}

/** Threats a year before breathers and defences (V-380 q2): base, people and wealth, times the
 * temper, at most `most`. */
export function paceOf(world: WorldState, content: EngineContent): number {
  const p = content.storyteller.pace;
  const people = alive(world).length;
  const raw = p.base + p.person * people + p.wealth * wealthOf(world, content);
  return Math.min(p.most, raw * temperOf(world.seed, content).factor);
}

/** How far the odds are back after the last death (V-380 q3): 0 for `none` days, then up to 1
 * over `back` days. */
export function breatherOf(world: WorldState, content: EngineContent): number {
  const death = storyState(world)['death'] ?? 0;
  if (!death) return 1;
  const b = content.storyteller.breather;
  const days = (world.tick - (death - 1)) / TICKS_PER_DAY;
  return days < b.none ? 0 : Math.min(1, (days - b.none) / b.back);
}

/** No quiet spell now (V-380 q5): `quiet.days` since the last quiet line and the last threat. */
export function calmNow(world: WorldState, content: EngineContent): boolean {
  const s = storyState(world);
  const last = Math.max(s['quiet'] ?? 0, s['threat'] ?? 0);
  return !last || world.tick - (last - 1) >= content.storyteller.quiet.days * TICKS_PER_DAY;
}

/** How much built defences cut a guarded kind's odds (V-380 q4), at most `defences.most`. */
export function defenceCut(world: WorldState, content: EngineContent): number {
  const d = content.storyteller.defences;
  const works = d.works.reduce(
    (n, w) => n + (postsOf(world, w.kind).some((f) => f['state'] === 'built') ? w.cut : 0),
    0,
  );
  const goods = content.fight.defence.rack.goods;
  const racked = goods.filter((g) => rackedCount(world, content, g.good) > 0).length * d.racked;
  return Math.min(d.most, works + racked);
}

/** A kind's share of the day's odds: its weight, less defences where they guard. */
export const kindWeight = (world: WorldState, content: EngineContent, k: ThreatKindDef): number =>
  k.weight * (k.defences ? 1 - defenceCut(world, content) : 1);

/** Threats a year now, before a kind's cause is asked (0 in the first year or a quiet spell). */
export function oddsNow(world: WorldState, content: EngineContent): number {
  const s = content.storyteller;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (day < s.quietYear || !calmNow(world, content)) return 0;
  return paceOf(world, content) * breatherOf(world, content);
}
