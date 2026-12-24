// What a haulers' look for loads (haul.ts) asks of an item by its kind alone (speed pass, V-425): a
// town's items are mostly of a few kinds, so each kind is worked out once a look.
import type { EngineContent } from '../core/index.ts';
import { dailyOf } from '../keep/index.ts';

/** What a look for loads asks of an item's kind alone, worked out once a look for each kind. */
export interface LoadNote {
  /** A kill lying whole, for the butcher's yard. */
  whole: boolean;
  /** For the midden or the yard, never a store. */
  dirt: boolean;
  /** Dirt or a kind haulers carry: any other kind moves only off a planned house's tiles. */
  carried: boolean;
  heap: EngineContent['town']['yard']['kinds'][number] | undefined;
  /** Tiles nearer it counts, as it spoils fast. */
  bonus: number;
}
export function noteOf(content: EngineContent, kind: string): LoadNote {
  const { haul, keep } = content.work;
  const whole = kind === content.town.butcher.item;
  const dirt = whole || haul.midden.includes(kind);
  return {
    whole,
    dirt,
    carried: dirt || haul.kinds.includes(kind),
    heap: content.town.yard.kinds.find((k) => k.item === kind),
    bonus: dailyOf(content, kind) >= keep.haulFirst ? keep.haulBonus : 0,
  };
}
