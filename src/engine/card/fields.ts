// A card's words (Phase 8P Slice 2, V-392): the fields its kind's title, body and plates fill in,
// read from the line that raised it and the valley now. Only what the player may know: names in
// the line, stores on the Stock sheet, the laws, the ask's words.
import {
  dayMonth,
  list,
  pronouns,
  TICKS_PER_DAY,
  countWord,
  type CardKindDef,
  type EngineContent,
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { alive, tableOf, entityOf } from '../entity/index.ts';
import { elderOf, factionsOf } from '../colony/index.ts';
import { grown } from '../family/index.ts';
import { lawDef, settingOf } from '../law/index.ts';
import { speakerOf, TRIBUTE } from '../raid/index.ts';
import { armedNow, bedPrice, gravePrice, keepOf, priceOf, voiceOf, wallPrice } from './price.ts';
import { dragonCases, dragonFields } from './dragon.ts';
import { cap, fillCard, type Fields } from './words.ts';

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

/** Words about the line's first actor: name and pronouns. */
function personFields(world: WorldState, id: number): Fields {
  const p = entityOf(world, 'person', id);
  if (!p) return {};
  return { name: p['name'] as string, ...pronouns(p) };
}

/** A law's setting one step towards `to` from where it stands. */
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

export const settingName = (content: EngineContent, law: string, id: string): string =>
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
  const others = alive(world).filter((p) => p.id !== path['person'] && grown(world, content, p));
  f['others'] = countWord(content, others.length);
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

/** What a card is about, for the plates limited to some cases and the words kept for them: a dark
 * path's id; an ask's `source`, after `need` for a village's real need; a turning point's trouble. */
export function casesOf(world: WorldState, content: EngineContent, e: SimEvent): string[] {
  const path = pathFor(world, e.id);
  if (path) return [path['path'] as string];
  const a = askFor(world, e.id);
  if (a) {
    const need = content.asks.village.find((d) => d.id === a['kind'])?.need;
    return [...(need ? ['need'] : []), a['source'] as string];
  }
  if (e.type.startsWith('raid.')) return ['raid'];
  if (e.type === 'below.up') return ['up'];
  if (e.type.startsWith('dragon.')) return dragonCases(world, content);
  const t = content.colony.troubles.kinds.find((k) => k.name === e.data['trouble']);
  return t ? [t.id] : [];
}

/** The fields of a card about ask `ask`: what is asked, by whom and by when, and its price. */
function askFields(
  world: WorldState,
  content: EngineContent,
  e: SimEvent,
  ask: EntityRow,
  f: Fields,
): void {
  f['what'] = ask['what'] as string;
  f['asker'] = ask['asker'] as string;
  const due = ask['due'] as number;
  f['when'] =
    f['due'] ?? (due ? `by ${dayMonth(content.calendar, due)}` : 'by the next harvest home');
  f['price'] =
    ask['good'] === 'guest'
      ? bedPrice(world, content, Math.max(1, e.actors.length))
      : priceOf(world, content, ask);
  f['halfPrice'] = priceOf(world, content, ask, true);
  f['keep'] = keepOf(world, content, ask);
}

/** A tribute card's fields (P8 Slice 5): who answers for the valley, and how the law stands. */
function tributeFields(world: WorldState, content: EngineContent, f: Fields): void {
  f['elder'] = (speakerOf(world, content)?.['name'] as string | undefined) ?? 'Nobody';
  f['stands'] = settingOf(world, content, TRIBUTE).name;
  f['voice'] = voiceOf(world, content);
}

/** A card's fields about what lives below (P8 Slice 7): what was found or came, its words with
 * capitals, and the gaps of the cave with the stone they take. */
function belowFields(world: WorldState, content: EngineContent, e: SimEvent, f: Fields): void {
  const told = content.below.words[e.type === 'below.up' ? 'card.up' : 'card.sign']!;
  f['They'] = cap(f['they']!);
  f['s'] = f['they'] === 'they' ? '' : 's';
  f['told'] = fillCard(told, f);
  Object.assign(f, wallPrice(world, content));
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
  pathFields(world, content, e, f);
  const ask = askFor(world, e.id);
  if (ask) askFields(world, content, e, ask, f);
  factionFields(world, content, e, f);
  if (e.type === 'turning.point' && e.actors.length > 1)
    f['names'] ??= list(e.actors.map((id) => nameOf(world, id)));
  if (e.type === 'below.sign' || e.type === 'below.up') belowFields(world, content, e, f);
  if (e.type === 'host.rose') {
    f['pyre'] = gravePrice(world, content, 'burn');
    f['stones'] = gravePrice(world, content, 'cairn');
  }
  if (e.type.startsWith('dragon.')) dragonFields(world, content, e, f);
  if (e.type === 'raid.asked') tributeFields(world, content, f);
  if (/\{arms\}/i.test(def.body + def.plates.map((p) => p.cost).join('')))
    f['arms'] = armedNow(world, content);
  f['day'] = String(Math.floor(e.tick / TICKS_PER_DAY));
  return f;
}
