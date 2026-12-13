// A law kept by custom (6F Slice 4, V-291 q1): the land law starts where the founders' people
// stand, the larger people's custom (the first founder's on a tie), with a `law.custom` line, and
// everyone answers it, founders of another people leaning to their own (`ownCustom`).
import type { EngineContent, LawDef, LawSettingDef, WorldState } from '../core/index.ts';
import { addEntity, alive } from '../entity/index.ts';
import { recordOf } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { answerAll } from './answer.ts';
import { lawRow } from './hours.ts';

/** The setting a people keeps by custom: the one whose `customs` list names it, else the start. */
export function customFor(def: LawDef, culture: string): LawSettingDef {
  const id = Object.entries(def.customs ?? {}).find(([, c]) => c.includes(culture))?.[0];
  return def.settings.find((s) => s.id === (id ?? def.start)) ?? def.settings[0]!;
}

/** The founders' larger people (the first founder's on a tie). */
function foundersPeople(world: WorldState): string {
  const count = new Map<string, number>();
  for (const p of alive(world).filter((q) => !q['stranger']))
    count.set(p['culture'] as string, (count.get(p['culture'] as string) ?? 0) + 1);
  let best = '';
  for (const [c, n] of count) if (n > (count.get(best) ?? 0)) best = c;
  return best;
}

/** Each law kept by custom that stands nowhere yet: its custom, with a line, answered by all. */
export function setCustoms(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const def of content.laws.laws.filter((d) => d.customs && !lawRow(world, d.id))) {
    const culture = foundersPeople(world);
    if (!culture) continue;
    const s = customFor(def, culture);
    const people = content.cultures.find((c) => c.id === culture)?.name ?? culture;
    const line = ctx.emit('law.custom', {
      causes: [world.begunEvent].filter((l) => l > 0),
      data: { law: def.law, setting: s.name, people },
    });
    addEntity(world, 'law', { law: def.id, setting: s.id, line, changed: world.tick });
    answerAll(ctx, def.id, s, line);
  }
}

/** A law still standing on its custom (its row set by `law.custom`): keeping it asks nothing, so
 * it raises no standing and no faction asks it back. */
export const keptByCustom = (world: WorldState, law: string): boolean =>
  recordOf(world, lawRow(world, law)?.['line'] as number)?.type === 'law.custom';

/** How a person leans to their own people's custom on `s` (`own` for, against otherwise). */
export function ownCustom(
  world: WorldState,
  content: EngineContent,
  person: number,
  s: LawSettingDef,
): { by: number; word: string } | undefined {
  const def = content.laws.laws.find((l) => l.settings.includes(s));
  if (!def?.customs || !def.own) return undefined;
  const p = (world.entities['person'] ?? []).find((q) => q.id === person);
  const culture = content.cultures.find((c) => c.id === p?.['culture']);
  if (!culture) return undefined;
  const mine = customFor(def, culture.id).id === s.id;
  return {
    by: mine ? def.own : -def.own,
    word: `${mine ? 'the way' : 'not the way'} of the ${culture.name}`,
  };
}
