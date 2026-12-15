// The dead law's rite and grave goods (6E Slice 7, V-327). The colony's dead law setting says what
// is done with the dead: buried, burned on a pyre of logs by the burial ground (no grave, nothing
// buried), or buried under a cairn of stones. A child is always buried. Someone who refuses the law
// buries only their own kin, their faith's way (the setting their faith leans to most, else Bury).
// Short of the pyre's or cairn's stuff in the store, the dead are buried, with a line. A grave
// (not a pyre) holds goods by the dead's faith (health.json `burial.goods`): a tool of their trade
// from the store, their cloak and bread for the road, two of the store's goods, or nothing.
import { pronouns, type EngineContent, type EntityRow, type WorldState } from '../core/index.ts';
import { kinOf, removeEntity } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import {
  freeTools,
  fromStore,
  inStore,
  storeCounts,
  takeFrom,
  toolsChanged,
  wornOf,
} from '../goods/index.ts';
import { answerTo, settingOf } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';

export type Rite = 'bury' | 'burn' | 'cairn';

/** The faiths.json id `person` holds, read from the faith tables as data. */
function faithId(world: WorldState, person: number): string | undefined {
  const f = (world.entities['faithful'] ?? []).find((r) => r['person'] === person);
  const c = f && (world.entities['creed'] ?? []).find((r) => r.id === f['creed']);
  return c?.['faith'] as string | undefined;
}

/** Whether `person` refuses the dead law. */
export const refusesDead = (ctx: SystemContext, person: number): boolean =>
  answerTo(ctx.world, ctx.content.health.burial.law, person)?.['answer'] === 'refuses';

/** Whether `p` will take up burying `dead`: a refuser only their own kin, or anyone once the body
 * has lain unburied long enough to be said (health `unburied`), so no body lies for ever. */
export const willBury = (ctx: SystemContext, p: EntityRow, dead: EntityRow): boolean =>
  !refusesDead(ctx, p.id) ||
  kinOf(ctx.world, p, dead.id) ||
  !!(ctx.world.entities['body'] ?? []).find((b) => b['person'] === dead.id)?.['alerted'];

/** The rite their faith leans to most on the dead law (a tie to the first listed); Bury when it
 * leans to none. */
function faithsWay(content: EngineContent, faith: string | undefined): Rite {
  const law = content.laws.laws.find((l) => l.id === content.health.burial.law);
  const best = (law?.settings ?? [])
    .filter((s) => s.rite && (s.faiths?.[faith ?? ''] ?? 0) > 0)
    .sort((a, b) => (b.faiths![faith!] ?? 0) - (a.faiths![faith!] ?? 0))[0];
  return best?.rite ?? 'bury';
}

/** The rite `burier` gives `dead`, and whether it is their own way against the law. */
export function riteFor(ctx: SystemContext, dead: EntityRow, burier: EntityRow): [Rite, boolean] {
  const { world, content } = ctx;
  if (!grown(world, content, dead)) return ['bury', false];
  if (refusesDead(ctx, burier.id)) return [faithsWay(content, faithId(world, burier.id)), true];
  return [settingOf(world, content, content.health.burial.law).rite ?? 'bury', false];
}

/** Takes a pyre's or a cairn's stuff from the store; false (nothing taken) when it is short. */
export function takeStuff(ctx: SystemContext, rite: Rite): boolean {
  if (rite === 'bury') return true;
  const need = ctx.content.health.burial[rite === 'burn' ? 'pyre' : 'cairn'];
  const have = storeCounts(ctx.world, [need.item]).get(need.item) ?? 0;
  if (have < need.count) return false;
  fromStore(ctx.world, need.item, need.count);
  return true;
}

/** An item kind's name with "a", "an" or "some" before it. */
function nameOf(content: EngineContent, kind: string): string {
  const name = content.items.find((i) => i.id === kind)?.name ?? kind;
  if (name.endsWith('s')) return `some ${name}`;
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
}

/** The tool kind `dead` worked most this last week (band `usage`), if any. */
function tradeKind(world: WorldState, dead: number): string | undefined {
  return (world.entities['usage'] ?? [])
    .filter((u) => u['person'] === dead && (u['minutes'] as number) > 0)
    .sort((a, b) => (b['minutes'] as number) - (a['minutes'] as number) || a.id - b.id)[0]?.[
    'kind'
  ] as string | undefined;
}

/** Kinds of item counted as goods to lay with the dead (items.json `kind`). */
const MADE = new Set(['artifact', 'book', 'gear', 'goods', 'tool']);

/** Two made goods lying free in the store (not food or raw stuff), the most plentiful first. */
function twoGoods(world: WorldState, content: EngineContent): string[] {
  const made = content.items.filter((i) => MADE.has(i.kind));
  const counts = storeCounts(
    world,
    made.map((i) => i.id),
  );
  return made
    .filter((i) => (counts.get(i.id) ?? 0) > 0)
    .sort((a, b) => counts.get(b.id)! - counts.get(a.id)! || (a.id < b.id ? -1 : 1))
    .slice(0, 2)
    .map((i) => i.id);
}

/** Lays `dead`'s grave goods by their faith, taken from the store (or what they wear): the names
 * laid with them and how many. */
export function layGoods(ctx: SystemContext, dead: EntityRow): { names: string[]; worth: number } {
  const { world, content } = ctx;
  const how = content.health.burial.goods[faithId(world, dead.id) ?? ''] ?? 'none';
  const names: string[] = [];
  if (how === 'tool') {
    const kind = tradeKind(world, dead.id);
    const tool = kind
      ? freeTools(world, content, kind).find((i) =>
          inStore(world, i['x'] as number, i['y'] as number, i['z'] as number),
        )
      : undefined;
    if (tool) {
      names.push(nameOf(content, tool['kind'] as string));
      takeFrom(world, tool, 1);
      toolsChanged(world);
    }
  } else if (how === 'cloak') {
    const cloak = wornOf(world, dead.id).find((i) => i['kind'] === 'cloak');
    if (cloak) {
      const cloakName = content.items.find((i) => i.id === 'cloak')?.name ?? 'cloak';
      names.push(`${pronouns(dead).their} ${cloakName}`);
      removeEntity(world, 'item', cloak.id);
    }
    const bread = content.health.burial.bread;
    if (fromStore(world, bread, 1)) names.push('bread for the road');
  } else if (how === 'two') {
    for (const kind of twoGoods(world, content))
      if (fromStore(world, kind, 1)) names.push(nameOf(content, kind));
    toolsChanged(world);
  }
  return { names, worth: names.length };
}
