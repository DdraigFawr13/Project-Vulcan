// How a person's faith leans a law setting (6B Bundle 4, P6.8, V-161, V-187): a setting's
// `values` say what it serves (+1) or harms (−1); a follower leans towards one that serves what
// their faith holds sacred, and against one that serves what it abhors, by worship.json `lean` at
// devotion 10, scaled down with their devotion. Read from the faith tables (engine faith) as data,
// so the law imports nothing of the faith system.
import { ofPerson, entityOf } from '../entity/index.ts';
import type { EngineContent, LawSettingDef, WorldState } from '../core/index.ts';

export interface FaithLean {
  by: number;
  word: string;
  key: string;
}

/** A person's creed row, its faiths.json def and their lean at their devotion, if they hold one. */
function heldFaith(world: WorldState, content: EngineContent, person: number) {
  const f = ofPerson(world, 'faithful', person)[0];
  const creed = f && entityOf(world, 'creed', f['creed'] as number);
  const def = creed && content.faiths.defs.find((d) => d.id === creed['faith']);
  if (!f || !creed || !def) return undefined;
  return { creed, def, lean: Math.round((content.worship.lean * (f['devotion'] as number)) / 10) };
}

/** What a faith says of a setting that serves (`sign` over 0) or harms a value it takes a side on. */
function saysOf(value: string, sacred: boolean, sign: number, days: string): string {
  const holds = sacred ? `holds ${value} sacred` : `abhors ${value}`;
  return `${holds} and sees ${sign > 0 ? 'it' : 'none'} in ${days}`;
}

export function faithLeans(
  world: WorldState,
  content: EngineContent,
  person: number,
  s: LawSettingDef,
): FaithLean[] {
  const held = (s.values || s.faiths) && heldFaith(world, content, person);
  if (!held || !held.lean) return [];
  const { def, creed, lean } = held;
  const name = (creed['name'] as string).replace(/^The /, 'the ');
  const out: FaithLean[] = [];
  // 6F Slice 4 (V-291 q3), 6E Slice 7 (V-327 q1): a faith's own lean on the setting, in its own
  // words (the Wells keep the river holy against bending the land; the Blood Moon takes its dead
  // in fire).
  const own = s.faiths?.[def.id] ?? 0;
  const say = s.faithSay?.[def.id];
  if (own && say) out.push({ by: own * lean, word: `${name} ${say}`, key: `faith.${creed.id}` });
  for (const [value, sign] of Object.entries(s.values ?? {})) {
    const sacred = def.sacred.includes(value);
    if (!sacred && def.abhors !== value) continue;
    out.push({
      by: (sacred ? sign : -sign) * lean,
      word: `${name} ${saysOf(value, sacred, sign, s.days)}`,
      key: `faith.${creed.id}.${value}`,
    });
  }
  return out;
}
