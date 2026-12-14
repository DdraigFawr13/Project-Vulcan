// Rolling a gift (P7 Slice 1, V-320, V-325): tier from the race's `magicTierWeights`, the odds of
// Gifted or stronger raised for a child of a Gifted parent (q2) and for a child born near a
// surface aura spot (q1), never past the cap; school from a Gifted parent, else the spot, else
// the race's `affinityWeights` (q4); power within the tier.
import type { AuraSpot, EngineContent, RngStream } from '../core/index.ts';
import { isGifted } from './tables.ts';

type Race = EngineContent['races'][number];

/** Each tier's weight for a person of `race`, Gifted-or-stronger times `times`, then held to the
 * cap (never more than `cap.most` in `cap.of`); tiers in `never` are left out. Whole numbers. */
export function tierWeights(content: EngineContent, race: Race, times: number): [string, number][] {
  const g = content.gift;
  const rows = content.tiers
    .filter((t) => !g.never.includes(t.id))
    .map((t): [string, number, boolean] => [
      t.id,
      race.magicTierWeights[t.id] ?? 0,
      isGifted(content, t.id),
    ]);
  const hi = rows.reduce((s, [, w, up]) => s + (up ? w : 0), 0);
  const lo = rows.reduce((s, [, w, up]) => s + (up ? 0 : w), 0);
  // Raised weights stay under most / (of - most) of the rest (no cap when nothing is below).
  const top =
    g.cap.of > g.cap.most && lo > 0 ? (lo * g.cap.most) / (g.cap.of - g.cap.most) : Infinity;
  const scale = hi * times > top ? top / hi : times;
  return rows.map(([id, w, up]) => [id, up ? Math.floor(w * scale) : w]);
}

/** The nearest surface spot within `near` tiles of (x, y), if any. */
export function spotNear(
  content: EngineContent,
  spots: readonly AuraSpot[],
  x: number,
  y: number,
): AuraSpot | undefined {
  const most = content.gift.near * content.gift.near;
  const d = (s: AuraSpot) => (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
  return spots
    .filter((s) => s.z === 0 && d(s) <= most)
    .sort((a, b) => d(a) - d(b) || a.x - b.x || a.y - b.y)[0];
}

/** The school: half the time a Gifted parent's, else (near a spot) half the time the spot's, else
 * by the race's affinity weights. */
export function schoolFor(
  rng: RngStream,
  content: EngineContent,
  race: Race,
  parents: readonly string[],
  spot: string | undefined,
): string {
  const g = content.gift;
  if (parents.length && rng.int(100) < g.parent.school) return rng.pick(parents);
  if (spot && rng.int(100) < g.spot.school) return spot;
  const w = Object.entries(race.affinityWeights).filter(([, n]) => n > 0);
  return w.length ? rng.weighted(w) : (content.schools[0]?.id ?? '');
}

export interface Rolled {
  tier: string;
  school: string;
  power: number;
}

/** A tier, school and power for one of `race`: `parents` the schools of their Gifted parents,
 * `spot` the school of the spot they were born near. */
export function rollGift(
  rng: RngStream,
  content: EngineContent,
  race: Race,
  parents: readonly string[],
  spot: string | undefined,
): Rolled {
  const g = content.gift;
  const times = (parents.length ? g.parent.times : 1) * (spot ? g.spot.times : 1);
  const tier = rng.weighted(tierWeights(content, race, times));
  const def = content.tiers.find((t) => t.id === tier)!;
  const power = rng.between(def.minPower, def.maxPower);
  if (tier === content.tiers[0]?.id) return { tier, school: '', power };
  return { tier, school: schoolFor(rng, content, race, parents, spot), power };
}
