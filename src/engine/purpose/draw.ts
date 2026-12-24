// Who asks for which promise (Phase 8P Slice 5, V-418): each founder is weighed for each promise by
// what is true of them (their home's record, traits, their people's values and land custom, their
// skills), and the heaviest few are asked, each a different founder and a different group of laws.
// Read from the world, no dice drawn: the same valley is always asked the same.
import type { EngineContent, EntityRow, PromiseKindDef, WorldState } from '../core/index.ts';
import { alive, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { customFor, lawDef, settingOf } from '../law/index.ts';
import { neighboursOf } from '../region/index.ts';

/** One founder asking for one promise, and why, in words ("restless by nature"). */
export interface Asked {
  def: PromiseKindDef;
  by: EntityRow;
  why: string;
  weight: number;
}

/** What is true of a founder that a promise's `from` reads. */
interface Founder {
  p: EntityRow;
  traits: string[];
  /** Skill ids and levels, best first. */
  skills: { id: string; level: number }[];
  /** The kinds of trouble on their home's record. */
  home: string[];
  values: Readonly<Record<string, number>>;
  /** What their people's custom says of each law a promise reads it for. */
  custom: (law: string) => string;
}

interface Reason {
  weight: number;
  words: string;
}

function founderOf(world: WorldState, content: EngineContent, p: EntityRow): Founder {
  const skills = tableOf(world, 'skill')
    .filter((s) => s['person'] === p.id)
    .map((s) => ({ id: s['skill'] as string, level: s['level'] as number }))
    .sort((a, b) => b.level - a.level);
  const near = neighboursOf(world.seed, content).find((n) => n.name === p['home']);
  return {
    p,
    skills,
    traits: tableOf(world, 'trait')
      .filter((t) => t['person'] === p.id)
      .map((t) => t['trait'] as string),
    home: near?.reasons.map((r) => r.kind) ?? [],
    values: content.cultures.find((c) => c.id === p['culture'])?.values ?? {},
    custom: (law) => {
      const def = lawDef(content, law);
      return def ? customFor(def, p['culture'] as string).id : '';
    },
  };
}

/** What their home, nature and people say for promise `from`. */
function byBirth(content: EngineContent, def: PromiseKindDef, f: Founder): Reason[] {
  const { from } = def;
  const w = content.purpose.promise.because;
  // A home with two troubles speaks for the heavier alone, and before a trait of its weight.
  const homes = f.home.map((k) => ({ weight: from.home?.[k] ?? 0, words: w.home[k] ?? '' }));
  const heaviest = homes.sort((a, b) => b.weight - a.weight)[0];
  const out: Reason[] = heaviest ? [heaviest] : [];
  for (const t of f.traits)
    out.push({ weight: from.traits?.[t] ?? 0, words: w.trait.replace('{trait}', t) });
  for (const v of from.values ?? []) {
    const n = f.values[v.value];
    if (n === undefined) continue;
    if (v.least !== undefined && n >= v.least)
      out.push({ weight: v.weight, words: w.value[v.value] ?? '' });
    if (v.most !== undefined && n <= v.most) out.push({ weight: v.weight, words: w.loose });
  }
  const { custom } = from;
  if (custom && f.custom(custom.law) === custom.is)
    out.push({ weight: custom.weight, words: w.custom });
  return out;
}

/** What their skills say for it. */
function byTrade(content: EngineContent, def: PromiseKindDef, f: Founder): Reason[] {
  const { from } = def;
  const w = content.purpose.promise.because;
  const top = f.skills[0];
  if (!top) return [];
  const skill = (id: string) =>
    (content.abilities.find((a) => a.id === id)?.name ?? id).toLowerCase();
  const out: Reason[] = [
    { weight: from.top?.[top.id] ?? 0, words: w.top.replace('{skill}', skill(top.id)) },
  ];
  const best = from.best?.find((b) => top.level >= b.at);
  if (best) out.push({ weight: best.weight, words: w.best.replace('{skill}', skill(top.id)) });
  const { knows } = from;
  if (knows && f.skills.some((s) => s.id === knows.skill && s.level >= knows.at))
    out.push({ weight: knows.weight, words: w.knows.replace('{skill}', skill(knows.skill)) });
  return out;
}

/** A law it does not set already stands at what breaks it: nobody asks for what is broken. */
const stoodAgainst = (world: WorldState, content: EngineContent, def: PromiseKindDef): boolean =>
  Object.entries(def.breaks).some(
    ([law, settings]) =>
      !def.sets.some((s) => s.law === law) && settings.includes(settingOf(world, content, law).id),
  );

/** The promises the founders ask for, heaviest first. */
export function askedPromises(world: WorldState, content: EngineContent): Asked[] {
  const { kinds, plates } = content.purpose.promise;
  const all: Asked[] = [];
  const founders = alive(world)
    .filter((p) => grown(world, content, p))
    .map((p) => founderOf(world, content, p));
  for (const def of kinds.filter((k) => !stoodAgainst(world, content, k)))
    for (const f of founders) {
      const why = [...byBirth(content, def, f), ...byTrade(content, def, f)]
        .filter((r) => r.weight > 0)
        .sort((a, b) => b.weight - a.weight);
      const weight = why.reduce((n, r) => n + r.weight, 0);
      if (weight) all.push({ def, by: f.p, why: why[0]!.words, weight });
    }
  all.sort(
    (a, b) =>
      b.weight - a.weight || kinds.indexOf(a.def) - kinds.indexOf(b.def) || a.by.id - b.by.id,
  );
  const out: Asked[] = [];
  for (const a of all)
    if (out.length < plates && !out.some((o) => o.by.id === a.by.id || o.def.group === a.def.group))
      out.push(a);
  return out;
}
