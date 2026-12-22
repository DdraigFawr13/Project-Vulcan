// The region's record of each neighbour (P5.9, V-028): what its last `strangers.years` years in
// the Story Generator world give someone to leave for, by reason kind (strangers.json `reasons`):
// hunger, sickness, a feud, war, a people on the move. Each kind keeps its most telling event
// (the most important, then the latest) in the package's own words. Pure; draws no randomness.
import type { EngineContent, TemperDef } from '../core/index.ts';
import { narrator, storyWorld, type WorldState } from './story.ts';
import { siteOf, valleyOf } from './system.ts';

export interface Reason {
  kind: string;
  /** The record's line for it, in the Story Generator's words. */
  line: string;
}

export interface Neighbour {
  name: string;
  /** Culture id. */
  culture: string;
  days: number;
  dir: string;
  /** The site's kind in the world: hamlet, village, town, city, fortress, hold, mine, temple, port. */
  kind: string;
  /** Its reasons, in content `kinds` order; none for a quiet place. */
  reasons: Reason[];
  /** A world disease (health.json `ills` with `world`) that struck it in the world's last
   * `sick.fresh` years, which its people may still carry (P5.7), with the record's line. */
  sick?: { ill: string; line: string };
}

const kept = new WeakMap<WorldState, Map<string, Neighbour[]>>();

/** The valley's neighbours with their recent record, or none for a plain seed. */
export function neighboursOf(seed: string, content: EngineContent): Neighbour[] {
  const found = valleyOf(seed, content);
  if (!found) return [];
  const world = storyWorld(siteOf(seed)!.region, content);
  const cache = kept.get(world) ?? new Map<string, Neighbour[]>();
  kept.set(world, cache);
  const known = cache.get(seed);
  if (known) return known;
  const def = content.strangers;
  const last = world.events.reduce((m, e) => Math.max(m, e.day), 0);
  const since = last - Math.floor((last * def.years) / content.region.world.years);
  const told = narrator(world, content);
  const sites = [...world.sites.values()];
  const out = found.valley.near.flatMap((n) => {
    const culture = content.cultures.find((c) => c.name === n.culture || c.id === n.culture);
    if (!culture) return [];
    const cell = sites.find((s) => s.name === n.name)?.cell;
    const best = new Map<string, (typeof world.events)[number]>();
    for (const e of world.events) {
      const kind = def.reasons[e.type];
      if (cell === undefined || e.place !== cell || e.day < since || !kind) continue;
      const b = best.get(kind);
      if (!b || e.importance > b.importance || (e.importance === b.importance && e.day > b.day))
        best.set(kind, e);
    }
    const fresh =
      last - Math.floor((last * content.health.sick.fresh) / content.region.world.years);
    const worldIlls = content.health.ills.filter((d) => d.world).map((d) => d.id);
    const latest = world.events
      .filter((e) => e.place === cell && e.day >= fresh && worldIlls.includes(e.type))
      .sort((a, b) => b.day - a.day)[0];
    const sick = latest && { ill: latest.type, line: told.renderEvent(latest) };
    const reasons = def.kinds
      .filter((k) => best.has(k.id))
      .map((k) => ({ kind: k.id, line: told.renderEvent(best.get(k.id)!) }));
    const row = { name: n.name, culture: culture.id, days: n.days, dir: n.dir, kind: n.kind };
    return [{ ...row, reasons, ...(sick && { sick }) }];
  });
  cache.set(seed, out);
  return out;
}

/** A hostile line on a neighbour's record (V-380 q1): its reason kind and where. */
export interface HostileLine {
  neighbour: string;
  kind: string;
  line: string;
}

/** The neighbours' record lines of a hostile kind (storyteller.json `temper.hostile`: a war, a
 * feud, a famine in their last `strangers.years` years): who may raid, and the valley's temper. */
export function hostileOf(seed: string, content: EngineContent): HostileLine[] {
  const kinds = content.storyteller.temper.hostile.map((h) => h.kind);
  return neighboursOf(seed, content).flatMap((n) =>
    n.reasons.filter((r) => kinds.includes(r.kind)).map((r) => ({ neighbour: n.name, ...r })),
  );
}

/** The valley's temper (V-380 q1): the last kind whose `from` the hostile lines reach. */
export function temperOf(seed: string, content: EngineContent): TemperDef {
  const n = hostileOf(seed, content).length;
  const kinds = content.storyteller.temper.kinds;
  return kinds.filter((k) => n >= k.from).at(-1) ?? kinds[0]!;
}
