// Tools in use (Bundle 3, V-088, V-041): nobody is handed a tool. Taking up work a tool serves, a
// person with none of that kind takes the best free one in the store; every minute of that work is
// counted per kind (a week's worth, decayed at midnight) and wears the tool they hold; at dawn the
// person who has worked a kind most takes a better free tool from the store, then the next most, each
// whose own tool is beaten by one; the old one goes to whoever holds the worst of the kind (and
// works it), else back. Hours are each person's own. A tool at no wear left breaks. The work's minutes are divided by the tool's speed.
import {
  clockAt,
  TICKS_PER_DAY,
  yearNow,
  type EngineContent,
  type EntityRow,
} from '../core/index.ts';
import { addEntity, charmOn, removeEntity, wayBy, type Schemas } from '../entity/index.ts';
import {
  betterTool,
  freeTools,
  itemsOf,
  heldBy,
  HELD,
  isWorn,
  restOf,
  speedOf,
  toolOf,
  toolsChanged,
  wornAsk,
} from '../goods/index.ts';
import { markPercent } from '../health/index.ts';
import { hoursOf } from '../law/index.ts';
import { canReach } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { childJobs } from './priority.ts';
import { people, spotOf } from './spots.ts';

export const TOOL_TABLES: Schemas = {
  /** Minutes `person` has worked with a kind of tool (tools.json) over the last week, decayed at
   * midnight: "who does that work most". */
  usage: { person: 'entity', kind: 'text', minutes: 'count' },
};

const usageRows = (ctx: SystemContext): EntityRow[] => ctx.world.entities['usage'] ?? [];

/** The kind of tool that serves a piece of work (`fell`, `split`, `quarry`, `mine`, `farm`,
 * `build`, `carpentry`), if any. */
export const kindServing = (content: EngineContent, use: string) =>
  content.tools.kinds.find((k) => k.serves.includes(use));

/** The best tool of `kind` that `person` holds. */
export const bestHeld = (ctx: SystemContext, person: number, kind: string): EntityRow | undefined =>
  heldBy(ctx.world, ctx.content, person)
    .filter((i) => toolOf(ctx.content, i)?.kind === kind)
    .sort((a, b) => speedOf(ctx.content, b) - speedOf(ctx.content, a) || a.id - b.id)[0];

/** The speed (per cent) `person` works at in a kind of work: their best tool of the kind the
 * work uses, else `tools.none`. */
export function toolPercent(
  ctx: Pick<SystemContext, 'world' | 'content'>,
  person: number,
  use: string,
): number {
  const { world, content } = ctx;
  const kind = kindServing(content, use);
  if (!kind) return 100;
  const best = heldBy(world, content, person)
    .filter((i) => toolOf(content, i)?.kind === kind.id)
    .reduce((n, i) => Math.max(n, speedOf(content, i) + charmSpeed(world, content, i)), 0);
  return best || content.tools.none;
}

/** An air or life enchantment works a tenth faster (P7 Slice 6, V-343 defaults). */
function charmSpeed(world: SystemContext['world'], content: EngineContent, item: EntityRow) {
  const school = charmOn(world, item.id)?.['school'] as string | undefined;
  return school && content.cunning.enchant.schools[school]?.gift === 'speed'
    ? content.cunning.enchant.speed
    : 0;
}

/** A child never holds an enchanted thing (V-343 defaults). */
function barred(ctx: SystemContext, p: EntityRow, item: EntityRow): boolean {
  if (!charmOn(ctx.world, item.id)) return false;
  const race = ctx.content.races.find((r) => r.id === p['race']);
  return !!race && yearNow(ctx.world, ctx.content) - (p['born'] as number) < race.maturityYears;
}

/** How much faster than plain hands-and-stone `person` works at a kind of work (1 for a stone
 * tool, 0.75 with none): for mining (Bundle 2) as for felling, quarrying, farming, building,
 * carpentry and splitting. Work minutes are divided by it. */
export const toolFactor = (
  world: SystemContext['world'],
  content: EngineContent,
  person: number,
  use: string,
): number => toolPercent({ world, content }, person, use) / 100;

const nameOf = (content: EngineContent, item: EntityRow): string => {
  const def = content.items.find((i) => i.id === item['kind'])!;
  const q = item['quality'] as string;
  const what = `${q === 'plain' ? '' : `${q} `}${def.name}`;
  return `${/^[aeiou]/.test(what) ? 'an' : 'a'} ${what}`;
};

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** A tool put back is kept with the cart again. */
function putBack(ctx: SystemContext, item: EntityRow): void {
  Object.assign(item, { owner: 0, state: '', ...restOf(ctx.world, ctx.content) });
  toolsChanged(ctx.world);
}

/** What a tool's line cites: the line that made it, else (a tool with none) its holder's arrival. */
const causesOf = (item: EntityRow, p: EntityRow): number[] =>
  [item['made'] as number, p['arrived'] as number].filter((l) => l > 0).slice(0, 1);

type Heir = { person: EntityRow; theirs: EntityRow | undefined };

/** Who a tool just put down goes to: among those who work its kind, the one whose held tool of it
 * is worst (none is worse than any) and beaten by it; most minutes first among equals. */
function heirOf(ctx: SystemContext, old: EntityRow, giver: number, kind: string): Heir | undefined {
  let heir: Heir | undefined;
  for (const row of mostUsed(ctx, kind)) {
    const person = people(ctx.world).find((q) => q.id === row['person']);
    if (!person || person.id === giver || barred(ctx, person, old)) continue;
    const theirs = bestHeld(ctx, person.id, kind);
    if (theirs && !betterTool(ctx.content, old, theirs)) continue;
    if (!heir || (heir.theirs && (!theirs || betterTool(ctx.content, heir.theirs, theirs))))
      heir = { person, theirs };
  }
  return heir;
}

/** A child holds only tools for the work a child may do (V-376 q5, LESSONS 2026-12-21): a baby
 * splitting no firewood was taking an axe. Anyone grown may hold any. */
function childMay(ctx: SystemContext, p: EntityRow, kind: string): boolean {
  const jobs = childJobs(ctx.world, ctx.content, p);
  if (!jobs) return true;
  const serves = ctx.content.tools.kinds.find((k) => k.id === kind)?.serves ?? [];
  return serves.some((use) => jobs.includes(use));
}

/** `p` takes the tool `item`, handing back the one of its kind they hold (if any); with `down`,
 * that old one goes to whoever holds the worst of the kind, if it is better than theirs. */
export function giveTool(
  ctx: SystemContext,
  item: EntityRow,
  p: EntityRow,
  why: string,
  down = false,
): void {
  const { content } = ctx;
  const kind = toolOf(content, item)!.kind;
  if (!childMay(ctx, p, kind)) return;
  const old = bestHeld(ctx, p.id, kind);
  const heir = old && down ? heirOf(ctx, old, p.id, kind) : undefined;
  const line = ctx.emit('tool.taken', {
    causes: causesOf(item, p),
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, what: nameOf(content, item), why },
      back: old && !heir ? ` ${cap(nameOf(content, old))} went back to the cart.` : '',
    },
  });
  Object.assign(item, { owner: p.id, state: 'held', ...HELD });
  toolsChanged(ctx.world);
  if (!old) return;
  if (!heir) return putBack(ctx, old);
  const { person, theirs } = heir;
  ctx.emit('tool.handedDown', {
    causes: [line],
    actors: [p.id, person.id],
    data: {
      ...{ name: p['name'] as string, to: person['name'] as string },
      what: nameOf(content, old).replace(/^an? /, 'their '),
      why: theirs
        ? `whose ${nameOf(content, theirs).replace(/^an? /, '')} was ${isWorn(content, theirs) ? 'worn' : 'the poorer'}`
        : `who had no ${content.tools.kinds.find((k) => k.id === kind)!.name}`,
      back: theirs ? ` ${cap(nameOf(content, theirs))} went back to the cart.` : '',
    },
  });
  Object.assign(old, { owner: person.id });
  if (theirs) putBack(ctx, theirs);
}

/** A person starting work a tool serves who holds none of that kind takes the best free one
 * they can reach in the store (no walking: the store is one place). */
export function equip(ctx: SystemContext, p: EntityRow, use: string): void {
  const { world, content } = ctx;
  const kind = kindServing(content, use);
  if (!kind || bestHeld(ctx, p.id, kind.id)) return;
  const item = freeTools(world, content, kind.id).find(
    (i) => canReach(content, world.map, spotOf(p), spotOf(i)) && !barred(ctx, p, i),
  );
  if (item) giveTool(ctx, item, p, `they had no ${kind.name} for this work`);
}

/** Minutes of work of a kind a person with this tool does, which become fewer as it is faster,
 * and more with a lasting mark that slows their work (P5.6: a maimed arm, a stiff back). */
export function scaled(ctx: SystemContext, p: EntityRow, use: string, minutes: number): number {
  equip(ctx, p, use);
  const marked = markPercent(ctx.world, ctx.content, p.id, 'work');
  // A lean's built work place makes its jobs quicker (6U Slice 3: lean state, read as data), and
  // a finished big work its own (6U Slice 7: bigwork state).
  const key = `quick:${use}`;
  const sys = ctx.world.systems;
  const quick = Math.max(10, 100 - (sys['lean']?.[key] ?? 0) - (sys['bigwork']?.[key] ?? 0));
  const at = Math.ceil((minutes * quick) / 100);
  return Math.max(1, Math.ceil((at * 100 * 100) / (toolPercent(ctx, p.id, use) * marked)));
}

/** Whether the best tool `person` holds for this work is worn (P5.6: a worn tool is riskier). */
export function wornHeld(ctx: SystemContext, person: number, use: string): boolean {
  const kind = kindServing(ctx.content, use);
  const tool = kind && bestHeld(ctx, person, kind.id);
  return !!tool && isWorn(ctx.content, tool);
}

/** The wear one more minute of work puts on a tool: 1, or on a tool made by a smith who knew
 * steel only the share of minutes its way leaves (half as fast: every other minute); none on one
 * enchanted by earth (P7 Slice 6). */
function wearOf(ctx: SystemContext, tool: EntityRow): number {
  const content = ctx.content;
  const school = charmOn(ctx.world, tool.id)?.['school'] as string | undefined;
  if (school && content.cunning.enchant.schools[school]?.gift === 'wear') return 0;
  const keep = tool['steel'] ? 100 - wayBy(content, 'steel') : 100;
  const n = tool['worked'] as number;
  return Math.floor((n * keep) / 100) - Math.floor(((n - 1) * keep) / 100);
}

/** One minute of work with a kind of tool: counted for "who does it most", and wearing the tool
 * held, which breaks at no wear left (one notable line naming the hours worked). */
export function worked(ctx: SystemContext, p: EntityRow, use: string): void {
  const { world, content } = ctx;
  const kind = kindServing(content, use);
  if (!kind) return;
  const row = usageRows(ctx).find((r) => r['person'] === p.id && r['kind'] === kind.id);
  if (row) row['minutes'] = (row['minutes'] as number) + 1;
  else addEntity(world, 'usage', { person: p.id, kind: kind.id, minutes: 1 });
  const tool = bestHeld(ctx, p.id, kind.id);
  if (!tool) return;
  tool['worked'] = (tool['worked'] as number) + 1;
  tool['wear'] = (tool['wear'] as number) - wearOf(ctx, tool);
  if (!tool['worn']) wornLine(ctx, p, tool);
  if ((tool['wear'] as number) > 0) return;
  const broke = ctx.emit('tool.broke', {
    causes: causesOf(tool, p),
    actors: [p.id],
    data: {
      name: p['name'] as string,
      what: content.items.find((i) => i.id === tool['kind'])!.name,
      hours: Math.round((tool['worked'] as number) / 60),
    },
  });
  removeEntity(world, 'item', tool.id);
  toolsChanged(world);
  tallyBroken(world, content, tool['kind'] as string);
  lastOne(ctx, kind, broke);
}

/** The season's broken tools (V-391), for the Stock sheet now that a break is no alert: counts
 * per item in the people system's state (owner of the tool tables), `broke:<item>`, cleared when
 * a new season (`brokeIn`, 1 + year × seasons + season) begins. */
function tallyBroken(world: SystemContext['world'], content: EngineContent, item: string): void {
  const st = (world.systems['people'] ??= {});
  const season = seasonNumber(world.tick, content);
  if (st['brokeIn'] !== season)
    for (const k of Object.keys(st)) if (k.startsWith('broke:')) delete st[k];
  st['brokeIn'] = season;
  st[`broke:${item}`] = (st[`broke:${item}`] ?? 0) + 1;
}

const seasonNumber = (tick: number, content: EngineContent): number => {
  const c = clockAt(tick, content.calendar);
  return 1 + (c.year - 1) * content.calendar.seasons.length + c.season;
};

/** Tools broken this season, by item, most first: what the Stock sheet tells (V-391). */
export function brokenThisSeason(
  world: SystemContext['world'],
  content: EngineContent,
): { item: string; count: number }[] {
  const st = world.systems['people'] ?? {};
  if (st['brokeIn'] !== seasonNumber(world.tick, content)) return [];
  return Object.entries(st)
    .filter(([k]) => k.startsWith('broke:'))
    .map(([k, count]) => ({ item: k.slice(6), count }))
    .sort((a, b) => b.count - a.count || (a.item < b.item ? -1 : 1));
}

/** Every tool of `kind` in the valley, free or held. */
export const toolsOfKind = (
  world: SystemContext['world'],
  content: EngineContent,
  kind: string,
): EntityRow[] => itemsOf(world).filter((i) => toolOf(content, i)?.kind === kind);

/** The valley's last tool of a needed kind broke: one notable line naming the work that stops
 * (V-195), kept as the line the waiting and knapping cite. */
function lastOne(ctx: SystemContext, kind: EngineContent['tools']['kinds'][number], broke: number) {
  if (!kind.needed?.length || toolsOfKind(ctx.world, ctx.content, kind.id).length) return;
  // Stock warns while none of the kind is left (V-391), kept with the season's breaks.
  (ctx.world.systems['people'] ??= {})[`lost:${kind.id}`] = 1;
  ctx.state[`none.${kind.id}`] = ctx.emit('tool.lastBroke', {
    causes: [broke],
    data: { kind: kind.name, stops: kind.stops ?? kind.needed.join(' and ') },
  });
}

/** Once, when a held tool wears under its worn line: the better one it asks for and its ingots,
 * which the smelter, miners and smith then work to fill (Morgan's card, P4.9). */
function wornLine(ctx: SystemContext, p: EntityRow, tool: EntityRow): void {
  const { content } = ctx;
  const t = content.items.find((i) => i.id === tool['kind'])!;
  const next = wornAsk(content, tool);
  if (!t.tool || !next?.ingot) return;
  const kind = content.tools.kinds.find((k) => k.id === t.tool!.kind)!;
  const ingot = content.items.find((i) => i.id === next.ingot)?.name ?? next.ingot;
  tool['worn'] = ctx.emit('tool.worn', {
    causes: causesOf(tool, p),
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, what: t.name, better: next.name, kind: kind.name },
      ...{ ingots: kind.ingots, ingot },
    },
  });
}

/** Minutes per person per kind, most first, ties by person id. */
export function mostUsed(ctx: SystemContext, kind: string): EntityRow[] {
  const alive = new Set(
    people(ctx.world)
      .filter((q) => q['status'] === 'alive')
      .map((q) => q.id),
  );
  return usageRows(ctx)
    .filter(
      (r) => r['kind'] === kind && (r['minutes'] as number) > 0 && alive.has(r['person'] as number),
    )
    .sort(
      (a, b) =>
        (b['minutes'] as number) - (a['minutes'] as number) ||
        (a['person'] as number) - (b['person'] as number),
    );
}

/** Each minute: at midnight the week's counts decay; at the hour work starts for someone (their
 * own hours, the law's or the custom), each of them who works a kind, most first, takes the best
 * free tool of it if it beats theirs, the store permitting. */
export function toolsDaily(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (world.tick % TICKS_PER_DAY === 0)
    for (const r of usageRows(ctx))
      r['minutes'] = Math.floor(
        ((r['minutes'] as number) * (content.tools.week - 1)) / content.tools.week,
      );
  const c = clockAt(world.tick, content.calendar);
  if (c.minute !== 0) return;
  for (const kind of content.tools.kinds) {
    for (const row of mostUsed(ctx, kind.id)) {
      const p = people(world).find((q) => q.id === row['person']);
      if (!p || hoursOf(world, content, p.id).workFrom !== c.hour) continue;
      const free = freeTools(world, content, kind.id).find((i) => !barred(ctx, p, i));
      const mine = bestHeld(ctx, p.id, kind.id);
      if (free && (!mine || betterTool(content, free, mine)))
        giveTool(ctx, free, p, `a better ${kind.name} lay at the cart`, true);
    }
  }
}

/** Speed of the best tool of `kind` that `person` holds (0 for none), quality included. */
export const heldSpeed = (ctx: SystemContext, person: number, kind: string): number => {
  const t = bestHeld(ctx, person, kind);
  return t ? speedOf(ctx.content, t) : 0;
};

/** Speed of the tool's material alone, quality left out (0 if it is not a tool). */
export const materialSpeed = (content: EngineContent, item: EntityRow): number =>
  content.tools.materials.find((m) => m.id === toolOf(content, item)?.material)?.speed ?? 0;

/** The best material (its speed) among the tools of `kind` that `person` holds; 0 for none. */
export const heldMaterial = (ctx: SystemContext, person: number, kind: string): number =>
  Math.max(
    0,
    ...heldBy(ctx.world, ctx.content, person)
      .filter((i) => toolOf(ctx.content, i)?.kind === kind)
      .map((i) => materialSpeed(ctx.content, i)),
  );
