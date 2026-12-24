// What the valley's laws say abroad (Phase 8P Slice 4, V-399). A changed law is heard once it has
// stood `notice.word` days; until then the old setting is. The Strangers law sets how many come
// and every other law changes who, some opening a reason nobody would have come for: all content
// (strangers.json `notice.laws`), one row for the settings that say the same.
import {
  TICKS_PER_DAY,
  type EngineContent,
  type NoticeLawDef,
  type WorldState,
} from '../core/index.ts';
import { addEntity, tableOf, type Schemas } from '../entity/index.ts';
import { lawDef, lawRow } from '../law/index.ts';

export const HEARD_TABLES: Schemas = {
  /** A law as the neighbours have heard it, and the line that set it so. */
  heard: { law: 'text', setting: 'text', line: 'event' },
};

/** Each day: a law that has stood `word` days since it changed is heard abroad. */
export function hearLaws(world: WorldState, content: EngineContent): void {
  const word = content.strangers.notice.word * TICKS_PER_DAY;
  for (const law of new Set(content.strangers.notice.laws.map((r) => r.law))) {
    const now = lawRow(world, law);
    if (!now || world.tick - (now['changed'] as number) < word) continue;
    const fields = { setting: now['setting'] as string, line: now['line'] as number };
    const row = tableOf(world, 'heard').find((h) => h['law'] === law);
    if (row) Object.assign(row, fields);
    else addEntity(world, 'heard', { law, ...fields });
  }
}

/** A row of `notice.laws` that is heard now, and the line that set its law (0 for a start). */
export interface Heard {
  def: NoticeLawDef;
  line: number;
}

/** The law rows heard abroad now. */
export function heardLaws(world: WorldState, content: EngineContent): Heard[] {
  return content.strangers.notice.laws.flatMap((def) => {
    const row = tableOf(world, 'heard').find((h) => h['law'] === def.law);
    const setting = (row?.['setting'] as string | undefined) ?? lawDef(content, def.law)?.start;
    const line = (row?.['line'] as number | undefined) ?? 0;
    return def.settings.includes(setting ?? '') ? [{ def, line }] : [];
  });
}

/** How a law bears on those who come for `kind`, in percent. */
export const bearing = (def: NoticeLawDef, kind: string): number =>
  ((def.all ?? 100) * (def.who?.[kind] ?? 100)) / 100;

/** The law that most draws those who come for `kind`: the one that opened the reason first, then
 * one that draws this kind (`who`), then one that draws everyone (`all`). */
export function lawDraw(world: WorldState, content: EngineContent, kind: string) {
  const own = (h: Heard) => (h.def.opens === kind ? Infinity : (h.def.who?.[kind] ?? 100));
  const best = heardLaws(world, content)
    .filter((h) => h.def.draws && (own(h) > 100 || bearing(h.def, kind) > 100))
    .sort((a, b) => (own(a) === own(b) ? 0 : own(b) - own(a)))[0];
  return best && { draws: best.def.draws!, line: best.line };
}

/** The law that most puts off those who come for `kind`, if a line set it. */
export function lawKeep(laws: readonly Heard[], kind: string) {
  const best = laws
    .filter((h) => h.line && h.def.keeps && bearing(h.def, kind) < 100)
    .sort((a, b) => bearing(a.def, kind) - bearing(b.def, kind))[0];
  return best && { keeps: best.def.keeps!, line: best.line };
}
