// The cunning one's other paid work (P7 Slice 6 part 4b, MAGIC.md "The bargain-witch"): when no
// sick grown-up wants easing, she finds a stash hidden by one on cunning.json `curse.find`'s
// paths (the light-fingered) and it lies loose again for the haulers to bring back to the store,
// or she sees a weak young beast through (flock's `dies` cleared). Each is found here; bargain.ts
// takes the fee and writes the `cunning.eased` line with the deed's words.
import { itemName, type EntityRow } from '../core/index.ts';
import { pathOf, personOf, moveItem } from '../entity/index.ts';
import { animalWord } from '../flock/index.ts';
import { itemsOf } from '../goods/index.ts';
import { grown } from '../family/index.ts';
import type { SystemContext } from '../sim/index.ts';

export interface Service {
  deed: string;
  causes: number[];
  actors: number[];
  /** What the service does, once it is paid for. */
  apply: () => void;
}

/** A stash hidden by a thief (not her own), found and loosed for the haulers. */
function findStash(ctx: SystemContext, w: EntityRow): Service | undefined {
  const { world, content } = ctx;
  const barn = new Set((world.entities['hidden'] ?? []).map((h) => h['item'] as number));
  const stash = itemsOf(world).find((i) => {
    if (i['state'] !== 'hid' || i['holder'] === w.id || barn.has(i.id)) return false;
    const thief = personOf(world, i['holder']);
    if (!thief || !grown(world, content, thief)) return false;
    const path = pathOf(world, thief.id)?.['path'];
    return !!path && content.cunning.curse.find.includes(path as string);
  });
  if (!stash) return undefined;
  const deed = content.cunning.curse.deeds.find
    .replace('{count}', String(stash['count'] as number))
    .replace('{what}', itemName(content, stash['kind'] as string).toLowerCase());
  return {
    deed,
    causes: [stash['made'] as number].filter((l) => l > 0),
    actors: [w.id],
    apply: () => moveItem(stash, { state: '', owner: 0, holder: 0 }),
  };
}

/** A weak young beast that would die, seen through. */
function weakYoung(ctx: SystemContext, w: EntityRow): Service | undefined {
  const { world, content } = ctx;
  const a = (world.entities['animal'] ?? []).find(
    (x) => x['young'] && (x['dies'] as number) > world.tick,
  );
  if (!a) return undefined;
  const deed = content.cunning.curse.deeds.birth.replace('{young}', animalWord(content, a));
  return { deed, causes: [], actors: [w.id], apply: () => (a['dies'] = 0) };
}

/** The first other service wanted today, if any. */
export const serviceFor = (ctx: SystemContext, w: EntityRow): Service | undefined =>
  findStash(ctx, w) ?? weakYoung(ctx, w);
