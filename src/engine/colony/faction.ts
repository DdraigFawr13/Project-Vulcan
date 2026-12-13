// Factions and petitions (P6.6, proposal P2, V-159). Daily, for each law that asks something,
// whoever is `strong` points short of keeping it (weighed alone: no elder, no faction) holds a
// grievance; when at least `least` people and `share` per cent of the colony hold one, they form a
// faction named from the setting's `faction` names and bring a petition for the setting one step
// back towards the custom. Members lean `lean` more against the law (law `weigh.ts`), and stay
// while they would not keep it alone. The petition is answered only through the law: changed to
// what it asks (or milder) it is heard; let stand (`letStand`), or left `days` unanswered, it is
// not. A faction breaks up when fewer than `least` still hold the grievance, or the law changes;
// it holds together `hold` days once formed whatever its members feel (6A review P5), and one
// that forms again against the same setting within `keepName` days takes its old name.
import {
  list,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type LawDef,
  type WorldState,
} from '../core/index.ts';
import { addEntity, removeEntity, alive } from '../entity/index.ts';
import { keptByCustom, lawDef, settingOf, weigh } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { addCause } from './standing.ts';
import { factionsOf } from './tables.ts';
import { feltMap } from './trouble.ts';

/** Laws everyone answers while they stand away from the custom, and that a faction could ask to
 * step back (never onto an `unset` setting: the Lord law before the lord, 6C). */
const asking = (world: WorldState, content: EngineContent): LawDef[] =>
  content.laws.laws.filter((d) => {
    const now = settingOf(world, content, d.id).id;
    if (d.split || now === d.start || keptByCustom(world, d.id)) return false;
    return !d.settings.find((s) => s.id === stepBack(d, now))?.unset;
  });

/** How far short of keeping `law` each person is, weighed alone. */
function grudges(world: WorldState, content: EngineContent, law: string): Map<number, number> {
  const s = settingOf(world, content, law);
  const obey = content.laws.answer.obey;
  const out = new Map<number, number>();
  for (const p of alive(world))
    out.set(p.id, obey - weigh(world, content, p.id, s, { alone: true }).will);
  return out;
}

/** The setting one step back towards the custom. */
function stepBack(def: LawDef, setting: string): string {
  const at = def.settings.findIndex((s) => s.id === setting);
  const start = def.settings.findIndex((s) => s.id === def.start);
  return def.settings[at + Math.sign(start - at)]!.id;
}

const answerLine = (world: WorldState, law: string, person: number): number =>
  ((world.entities['answer'] ?? []).find((a) => a['law'] === law && a['person'] === person)?.[
    'line'
  ] as number | undefined) ?? 0;

function form(ctx: SystemContext, def: LawDef, members: number[]): void {
  const { world, content } = ctx;
  const s = settingOf(world, content, def.id);
  const taken = new Set(factionsOf(world).map((f) => f['name'] as string));
  const names = (s.faction ?? []).filter((n) => !taken.has(n));
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const old = pastName(ctx, def.id, s.id);
  const name = old ?? names[day % Math.max(1, names.length)] ?? `Those against ${s.days}`;
  const causes = members.map((m) => answerLine(world, def.id, m)).filter((l) => l > 0);
  addFaction(ctx, def, members, { name, days: s.days, causes, asks: stepBack(def, s.id) });
}

/** What a new faction is: its name, what it stands against in words, the lines it formed from,
 * the setting it asks for; a trouble's (6U Slice 6) its trouble and the tick it holds to. */
export interface NewFaction {
  name: string;
  days: string;
  causes: number[];
  asks: string;
  trouble?: string;
  holds?: number;
}

/** A faction of `members` against law `def` as it stands: its line, its petition, its row. */
export function addFaction(
  ctx: SystemContext,
  def: LawDef,
  members: number[],
  o: NewFaction,
): number {
  const { world, content } = ctx;
  const s = settingOf(world, content, def.id);
  const people = alive(world).filter((p) => members.includes(p.id));
  const line = ctx.emit('colony.faction', {
    causes: o.causes,
    actors: members,
    data: { names: list(people.map((p) => p['name'] as string)), days: o.days, faction: o.name },
  });
  const askDef = def.settings.find((x) => x.id === o.asks)!;
  const petition = ctx.emit('colony.petition', {
    causes: [line],
    actors: members,
    data: { faction: o.name, asks: askDef.name, law: def.law, setting: s.name },
  });
  addEntity(world, 'faction', {
    ...{ law: def.id, setting: s.id, name: o.name, members, line, since: world.tick },
    ...{
      asks: o.asks,
      petition,
      due: world.tick + content.colony.petition.days * TICKS_PER_DAY,
      state: 'open',
      spoken: 0,
    },
    ...{ trouble: o.trouble ?? '', holds: o.holds ?? 0 },
  });
  return line;
}

/** The names a faction against `law`'s `setting` goes by: the setting's, or for a trouble's
 * (setting `trouble.<id>` in the name key) the trouble's. */
function namesOf(content: EngineContent, law: string, setting: string): readonly string[] {
  if (setting.startsWith('trouble.'))
    return content.colony.troubles.kinds.find((t) => `trouble.${t.id}` === setting)?.names ?? [];
  return lawDef(content, law)?.settings.find((x) => x.id === setting)?.faction ?? [];
}

/** State keys for the name a faction against `law`'s `setting` last went by and when it broke up. */
const nameKey = (law: string, setting: string): string => `faction:${law}.${setting}`;

/** The name of a faction against this setting that broke up within `keepName` days, if it is
 * free. */
export function pastName(ctx: SystemContext, law: string, setting: string): string | undefined {
  const key = nameKey(law, setting);
  const at = ctx.state[`${key}:at`];
  const k = ctx.state[key];
  if (at === undefined || !k) return undefined;
  if (ctx.world.tick - at > ctx.content.colony.faction.keepName * TICKS_PER_DAY) return undefined;
  const name = namesOf(ctx.content, law, setting)[k - 1];
  return name && !factionsOf(ctx.world).some((f) => f['name'] === name) ? name : undefined;
}

export function breakUp(ctx: SystemContext, f: EntityRow, why: string, causes: number[]): void {
  const setting = f['trouble'] ? `trouble.${f['trouble'] as string}` : (f['setting'] as string);
  const key = nameKey(f['law'] as string, setting);
  ctx.state[key] =
    namesOf(ctx.content, f['law'] as string, setting).indexOf(f['name'] as string) + 1;
  ctx.state[`${key}:at`] = ctx.world.tick;
  ctx.emit('colony.disbanded', {
    causes: [f['line'] as number, ...causes],
    actors: f['members'] as number[],
    data: { faction: f['name'] as string, why },
  });
  removeEntity(ctx.world, 'faction', f.id);
}

/** A law changed under a faction: its petition is heard if the law moved as far as it asked (or
 * further back); either way the faction's grievance with that setting is over. */
export function lawsMoved(ctx: SystemContext): void {
  const { world, content } = ctx;
  const st = content.colony.standing;
  for (const f of [...factionsOf(world)]) {
    const def = lawDef(content, f['law'] as string)!;
    const now = settingOf(world, content, def.id);
    if (now.id === f['setting']) continue;
    const set = (world.entities['law'] ?? []).find((r) => r['law'] === def.id)?.['line'] as number;
    const idx = (id: string) => def.settings.findIndex((s) => s.id === id);
    const start = idx(def.start);
    const asks = idx(f['asks'] as string);
    // A trouble's faction (6U Slice 6) asks a step that way, from custom or not: heard if the law
    // went at least as far.
    const from = idx(f['setting'] as string);
    const dir = Math.sign(asks - from);
    const back = f['trouble']
      ? (idx(now.id) - from) * dir >= (asks - from) * dir
      : Math.abs(idx(now.id) - start) <= Math.abs(asks - start);
    if (f['trouble'] && back) ctx.state[`heard:${f['trouble'] as string}`] = world.tick;
    const name = f['name'] as string;
    if (f['state'] === 'open' && back)
      addCause(ctx, 'answered', st.answered, st.answered.text.replace('{faction}', name), [set]);
    else if (f['state'] === 'open')
      addCause(ctx, 'ignored', st.ignored, st.ignored.text.replace('{faction}', name), [set]);
    breakUp(ctx, f, `the ${def.law} is now ${now.name}`, [set]);
  }
}

/** The `letStand` lever: the faction's open petition is turned down; the law stands. */
export function letStand(ctx: SystemContext, faction: number, cause: number): void {
  const f = factionsOf(ctx.world).find((x) => x.id === faction);
  if (!f || f['state'] !== 'open') {
    ctx.emit('command.refused', {
      causes: [cause],
      data: { kind: 'letStand', reason: 'no open petition' },
    });
    return;
  }
  const st = ctx.content.colony.standing.stood;
  f['state'] = 'stood';
  addCause(ctx, 'stood', st, st.text.replace('{faction}', f['name'] as string), [
    cause,
    f['petition'] as number,
  ]);
}

/** Daily: petitions left unanswered past their day; members come and go; new factions form. */
export function factionsDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const fd = content.colony.faction;
  const st = content.colony.standing;
  const band = alive(world);
  for (const f of [...factionsOf(world)]) {
    if (f['state'] === 'open' && world.tick >= (f['due'] as number)) {
      f['state'] = 'ignored';
      addCause(
        ctx,
        'ignored',
        st.ignored,
        st.ignored.text.replace('{faction}', f['name'] as string),
        [f['petition'] as number],
      );
    }
    const trouble = f['trouble'] as string;
    const g = trouble
      ? feltMap(world, content, trouble)
      : grudges(world, content, f['law'] as string);
    // In its first `hold` days (a trouble's turning point: to `holds`) a faction keeps every
    // living member, whatever they feel today.
    const holds = Math.max((f['since'] as number) + fd.hold * TICKS_PER_DAY, f['holds'] as number);
    const young = world.tick < holds;
    const held = (f['members'] as number[]).filter(
      (m) => g.has(m) && (young || (g.get(m) ?? 0) > 0),
    );
    const joining = [...g]
      .filter(([p, by]) => by >= fd.strong && !held.includes(p))
      .map(([p]) => p);
    if (held.length + joining.length === 0 || (!young && held.length + joining.length < fd.least)) {
      breakUp(ctx, f, 'the grievance has faded', []);
      continue;
    }
    for (const p of joining) {
      const q = band.find((x) => x.id === p)!;
      ctx.emit('colony.joined', {
        causes: [f['line'] as number, answerLine(world, f['law'] as string, p)].filter(
          (l) => l > 0,
        ),
        actors: [p],
        data: { name: q['name'] as string, faction: f['name'] as string },
      });
    }
    f['members'] = [...held, ...joining].sort((a, b) => a - b);
  }
  for (const def of asking(world, content)) {
    if (factionsOf(world).some((f) => f['law'] === def.id)) continue;
    const g = grudges(world, content, def.id);
    const strong = [...g].filter(([, by]) => by >= fd.strong).map(([p]) => p);
    if (strong.length >= fd.least && strong.length * 100 >= fd.share * band.length)
      form(
        ctx,
        def,
        strong.sort((a, b) => a - b),
      );
  }
}
