// A card's words (Phase 8P Slice 2, V-392): the fields its kind's title, body and plates fill in,
// read from the line that raised it and the valley now. Only what the player may know: names in
// the line, stores on the Stock sheet, the laws, the ask's words.
import {
  dayMonth,
  pronouns,
  TICKS_PER_DAY,
  type CardKindDef,
  type EngineContent,
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { tableOf, entityOf } from '../entity/index.ts';
import { elderOf, factionsOf } from '../colony/index.ts';
import { haveOf } from '../goods/index.ts';
import { lawDef, settingOf } from '../law/index.ts';

export type Fields = Record<string, string>;

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** `{key}` filled from `fields`; a key starting with a capital fills its field capitalised. */
export const fillCard = (text: string, fields: Fields): string =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => {
    const v = fields[key] ?? fields[key.charAt(0).toLowerCase() + key.slice(1)] ?? '';
    return key.charAt(0) === key.charAt(0).toUpperCase() ? cap(v) : v;
  });

/** The person a card raised by `e` is about: its kind's `actor` for the line, else the first. */
export const aboutOf = (def: CardKindDef, e: SimEvent): number =>
  e.actors[def.actor?.[e.type] ?? 0] ?? 0;

export const askFor = (world: WorldState, line: number): EntityRow | undefined =>
  tableOf(world, 'ask').find((a) => a['line'] === line);

export const pathFor = (world: WorldState, line: number): EntityRow | undefined =>
  tableOf(world, 'path').find((r) => r['line'] === line || r['opened'] === line);

export const factionFor = (world: WorldState, line: number): EntityRow | undefined =>
  factionsOf(world).find((f) => f['petition'] === line);

const nameOf = (world: WorldState, id: number): string =>
  (entityOf(world, 'person', id)?.['name'] as string | undefined) ?? '';

const list = (names: readonly string[]): string =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`;

/** Words about the line's first actor: name and pronouns. */
function personFields(world: WorldState, id: number): Fields {
  const p = entityOf(world, 'person', id);
  if (!p) return {};
  return { name: p['name'] as string, ...pronouns(p) };
}

/** The law a petition or a trouble asks, one step towards `to` from where it stands. */
export function stepTowards(
  world: WorldState,
  content: EngineContent,
  law: string,
  to: string,
): string | undefined {
  const def = lawDef(content, law);
  if (!def) return undefined;
  const ids = def.settings.map((s) => s.id);
  const at = ids.indexOf(settingOf(world, content, law).id);
  const goal = ids.indexOf(to);
  if (at < 0 || goal < 0 || at === goal) return undefined;
  return ids[at + Math.sign(goal - at)];
}

/** A hard season's trouble, by the name its turning line carries (or `id`). */
export function troubleAsk(
  world: WorldState,
  content: EngineContent,
  trouble: { id?: string; name?: string },
): { law: string; to: string } | undefined {
  const t = content.colony.troubles.kinds.find(
    (k) => k.id === trouble.id || (trouble.name !== undefined && k.name === trouble.name),
  );
  for (const a of t?.asks ?? []) {
    const to = stepTowards(world, content, a.law, a.to);
    if (to) return { law: a.law, to };
  }
  return undefined;
}

const settingName = (content: EngineContent, law: string, id: string): string =>
  lawDef(content, law)?.settings.find((s) => s.id === id)?.name ?? id;

/** A dark path's fields: its sign with what it comes to and what led to it (the line's own words,
 * V-406), and what the elder stands to lose. */
function pathFields(world: WorldState, content: EngineContent, e: SimEvent, f: Fields): void {
  const path = pathFor(world, e.id);
  if (!path) return;
  const def = content.callings.callings.find((c) => c.id === path['path']);
  // `means` ends in its own stop, and the body puts one after the sign.
  const means = (f['means'] ?? '').replace(/\.$/, '');
  const led = f['why'] ? `What led to it: ${f['why']}` : '';
  f['sign'] = [def?.stages[0]?.sign ?? '', means, led].filter(Boolean).join('. ');
  const elder = elderOf(world) === path['person'];
  const they = cap(f['they'] ?? '');
  f['elder'] = elder ? `${they} is the elder. ` : '';
  f['stays'] = elder ? `${they} stays the elder. ` : '';
  f['may'] = elder ? 'may stop being elder, and ' : '';
}

/** A petition's fields: the faction, its law, what it asks and who signed. */
function factionFields(world: WorldState, content: EngineContent, e: SimEvent, f: Fields): void {
  const faction = factionFor(world, e.id);
  if (!faction) return;
  const law = faction['law'] as string;
  f['faction'] = faction['name'] as string;
  f['law'] = lawDef(content, law)?.law ?? law;
  f['asks'] = settingName(content, law, faction['asks'] as string);
  f['setting'] = settingName(content, law, faction['setting'] as string);
  f['names'] = list((faction['members'] as number[]).map((id) => nameOf(world, id)));
}

/** A turning point's fields: who, and the law its people ask for. */
function turningFields(world: WorldState, content: EngineContent, e: SimEvent, f: Fields): void {
  if (e.type !== 'turning.point') return;
  if (e.actors.length > 1) f['names'] ??= list(e.actors.map((id) => nameOf(world, id)));
  const trouble =
    e.data['kind'] === 'lord'
      ? troubleAsk(world, content, { id: 'lord' })
      : troubleAsk(world, content, { name: String(e.data['trouble'] ?? '') });
  if (!trouble) return;
  f['law'] = lawDef(content, trouble.law)?.law ?? trouble.law;
  f['setting'] = settingName(content, trouble.law, trouble.to);
}

/** The fields a card raised by `e` fills in. */
export function fieldsOf(
  world: WorldState,
  content: EngineContent,
  e: SimEvent,
  def: CardKindDef,
): Fields {
  const data = Object.fromEntries(Object.entries(e.data).map(([k, v]) => [k, String(v)]));
  // The line's own words first: a great work's `name` is the work, not the first voice.
  const f: Fields = { ...personFields(world, aboutOf(def, e)), ...data };
  f['herbs'] = String(haveOf(world, content, 'herbs'));
  f['wood'] = String(haveOf(world, content, 'logs'));
  pathFields(world, content, e, f);
  const ask = askFor(world, e.id);
  if (ask) {
    f['what'] = ask['what'] as string;
    f['asker'] = ask['asker'] as string;
    const due = ask['due'] as number;
    f['when'] =
      f['due'] ?? (due ? `by ${dayMonth(content.calendar, due)}` : 'by the next harvest home');
  }
  factionFields(world, content, e, f);
  turningFields(world, content, e, f);
  f['day'] = String(Math.floor(e.tick / TICKS_PER_DAY));
  return f;
}
