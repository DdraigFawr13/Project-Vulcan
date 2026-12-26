// Troubles (6U Slice 6, V-285 q1 to q3): a strain many feel with no law behind it. A grown-up
// feels a trouble while they hold one of its memories fresh (colony.json `troubles`). Felt by at
// least V-159's `least` people and `share` per cent of the grown-ups `days` days running, it gets
// one `colony.trouble` line naming the share and those who feel it, citing their memories. A
// trouble with a law step left asks it: a faction forms at the law's setting, custom or not, and
// petitions for the step its members' memories already favour (hunger: Feasts few, else Strangers
// one step shut; cold: Hearths roaring; theft and blows: Punishment one step harder). One with no
// step or no law left (grief, fear of the wild, cold at roaring) stands in the ledger, for turning
// points. The lord's burden (`turning`) forms a faction only through its turning point. A trouble
// the valley's leans make its own (`leans`: fear where game is, the dark below where ore, salt or
// stone is dug) is heard at the lighter `land` bar, so the land picks the first troubles (V-318).
import {
  list,
  type EngineContent,
  type LawDef,
  type TroubleDef,
  type WorldState,
} from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { lawDef, settingOf } from '../law/index.ts';
import { memoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { addFaction } from './faction.ts';
import { nameFaction } from './factionname.ts';
import { factionsOf } from './tables.ts';

const MOST_CAUSES = 4;

const troubleDef = (content: EngineContent, id: string): TroubleDef | undefined =>
  content.colony.troubles.kinds.find((t) => t.id === id);

/** The grown-ups who feel `t` now, and the newest memory line behind each. */
function feelers(world: WorldState, content: EngineContent, t: TroubleDef): Map<number, number> {
  const ids = new Set(t.memories);
  const out = new Map<number, number>();
  for (const p of alive(world)) {
    if (!grown(world, content, p)) continue;
    const lines = memoriesOf(world, p.id)
      .filter((m) => ids.has(m['memory'] as string))
      .map((m) => m['line'] as number);
    if (lines.length) out.set(p.id, Math.max(...lines));
  }
  return out;
}

/** For a trouble's faction upkeep: each living person, `strong` if they feel trouble `id`, else 0
 * (faction.ts weighs these as it weighs a law's grudges). */
export function feltMap(
  world: WorldState,
  content: EngineContent,
  id: string,
): Map<number, number> {
  const t = troubleDef(content, id);
  const felt = t ? feelers(world, content, t) : new Map<number, number>();
  const strong = content.colony.faction.strong;
  return new Map(alive(world).map((p) => [p.id, felt.has(p.id) ? strong : 0]));
}

/** The first law step `t` asks that is left: one step from the law's setting towards `to`. */
export function askOf(
  world: WorldState,
  content: EngineContent,
  t: TroubleDef,
): { def: LawDef; asks: string } | undefined {
  for (const a of t.asks) {
    const def = lawDef(content, a.law);
    const now = def && settingOf(world, content, a.law).id;
    if (!def || now === a.to) continue;
    const idx = (id: string) => def.settings.findIndex((s) => s.id === id);
    const at = idx(now!);
    const next = def.settings[at + Math.sign(idx(a.to) - at)];
    if (next && !next.unset && def.settings[at] && !def.settings[at]!.unset)
      return { def, asks: next.id };
  }
  return undefined;
}

/** A faction of `members` from trouble `t`, asking `ask`, citing `causes`; held to `holds`. */
function formFrom(
  ctx: SystemContext,
  t: TroubleDef,
  ask: { def: LawDef; asks: string },
  members: number[],
  causes: number[],
  holds = 0,
): number {
  const fallback = `Those who feel ${t.name}`;
  const named = nameFaction(ctx, ask.def.id, `trouble.${t.id}`, t.names, members, fallback);
  return addFaction(ctx, ask.def, members, {
    ...{ ...named, days: t.name, causes, asks: ask.asks, trouble: t.id, holds },
  });
}

/** The lord's hard year (a turning point, V-285 q4): a faction from trouble `id` of `members`
 * that holds together to `holds`, citing `cause`; its line, or 0 when no step or law is left.
 * When a faction already stands on that law asking the same step (V-159's), they join it and it
 * holds together to `holds` instead (6U balance: the lord's year had never fired). */
export function troubleFaction(
  ctx: SystemContext,
  id: string,
  members: number[],
  cause: number,
  holds: number,
): number {
  const t = troubleDef(ctx.content, id);
  const ask = t && askOf(ctx.world, ctx.content, t);
  if (!t || !ask || !members.length) return 0;
  const standing = factionsOf(ctx.world).find((f) => f['law'] === ask.def.id);
  if (!standing) return formFrom(ctx, t, ask, members, [cause], holds);
  if (standing['asks'] !== ask.asks) return 0;
  const had = standing['members'] as number[];
  for (const p of alive(ctx.world).filter((q) => members.includes(q.id) && !had.includes(q.id)))
    ctx.emit('colony.joined', {
      causes: [standing['line'] as number, cause].filter((l) => l > 0),
      actors: [p.id],
      data: { name: p['name'] as string, faction: standing['name'] as string },
    });
  standing['members'] = [...new Set([...had, ...members])];
  standing['holds'] = Math.max(standing['holds'] as number, holds);
  return standing['line'] as number;
}

/** Whether the valley holds one of `t`'s leans, open or known (lean rows, read as data). */
const ownTrouble = (world: WorldState, t: TroubleDef): boolean =>
  (world.entities['lean'] ?? []).some(
    (r) => r['state'] !== 'gone' && !!t.leans?.includes(r['kind'] as string),
  );

/** The bar `t` is heard at: V-159's faction bar and `days`, or the lighter `land` bar for a
 * trouble the valley's leans make its own (V-318 q3). */
function barOf(world: WorldState, content: EngineContent, t: TroubleDef) {
  const { troubles: tr, faction: fd } = content.colony;
  return ownTrouble(world, t) ? tr.land : { least: fd.least, share: fd.share, days: tr.days };
}

/** Whether trouble `id` stands now: felt over its bar for its days, said or waiting its turn. */
export function troubled(world: WorldState, content: EngineContent, id: string): boolean {
  const t = content.colony.troubles.kinds.find((k) => k.id === id)!;
  return (world.systems['colony']?.[`trouble:${id}`] ?? 0) >= barOf(world, content, t).days;
}

/** Daily, after the law factions: each trouble's run of days over the bar; on its `days`th, its
 * line, and a faction if it asks a step no faction already stands on. State `trouble:<id>`: the
 * days running; `said:<id>`: 1 once this run has its line. */
export function troublesDay(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const tr = content.colony.troubles;
  const n = alive(world).filter((p) => grown(world, content, p)).length;
  for (const t of tr.kinds) {
    const bar = barOf(world, content, t);
    const felt = feelers(world, content, t);
    const over = felt.size >= bar.least && felt.size * 100 >= bar.share * n;
    const key = `trouble:${t.id}`;
    state[key] = over ? (state[key] ?? 0) + 1 : 0;
    if (!over) state[`said:${t.id}`] = 0;
    if (!over || state[key]! < bar.days || state[`said:${t.id}`]) continue;
    const ask = t.turning ? undefined : askOf(world, content, t);
    // A faction already stands on that law: the trouble waits its turn, unspoken.
    if (ask && factionsOf(world).some((f) => f['law'] === ask.def.id)) continue;
    state[`said:${t.id}`] = 1;
    const members = [...felt.keys()].sort((a, b) => a - b);
    const names = list(members.map((m) => alive(world).find((p) => p.id === m)!['name'] as string));
    const answer = ask
      ? tr.ask
          .replace('{law}', ask.def.law)
          .replace('{setting}', ask.def.settings.find((s) => s.id === ask.asks)!.name)
      : tr.none;
    const causes = [...new Set(felt.values())].sort((a, b) => b - a).slice(0, MOST_CAUSES);
    const line = ctx.emit('colony.trouble', {
      causes,
      actors: members,
      data: { share: `${felt.size} of ${n}`, trouble: t.name, names, answer, kind: t.id },
    });
    if (ask) formFrom(ctx, t, ask, members, [line]);
  }
}
