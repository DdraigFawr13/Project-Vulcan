// The weather-caller (P7 Slice 7 part 3, V-354 q4), read as data so the weather and the callings
// need not import engine rite: what the sky asks of a taught Gifted of water or air today (a
// drought `from` days past its start, or a hard frost at gift.json `cast.hard`), from the
// weather's own state; and the calls the weather answers at midnight (table `skycall`, owned by
// rite: `kind` rain, shower, warm or breath, for `day`, `by` days eased or degrees lifted).
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';

export interface SkyNeed {
  kind: 'drought' | 'frost';
  /** The drought's line, or the spell's in a frost. */
  cite: number;
  /** The drought's dry days so far (0 in a frost). */
  days: number;
  temp: number;
}

/** What the sky asks of a Gifted of `school` today, if anything. */
export function skyNeed(
  world: WorldState,
  content: EngineContent,
  school: string,
  from: number,
): SkyNeed | undefined {
  const w = world.systems['weather'];
  if (!w) return undefined;
  const temp = w['temp'] ?? 0;
  const days = w['droughtDays'] ?? 0;
  const past = days - content.seasons.storms.drought.days;
  if (school === 'water' && w['drought'] && past >= from)
    return { kind: 'drought', cite: w['drought'], days, temp };
  if (school === 'air' && temp <= content.gift.cast.hard)
    return { kind: 'frost', cite: w['spell'] ?? 0, days: 0, temp };
  return undefined;
}

/** The calls the weather answers on day `day`. */
export const skyCallsOn = (world: WorldState, day: number): EntityRow[] =>
  (world.entities['skycall'] ?? []).filter((c) => c['day'] === day);
