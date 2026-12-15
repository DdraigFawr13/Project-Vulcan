// Artifacts (P7 Slice 7 part 2, V-354 q3 and defaults): an old thing is found only, and rarely: 1
// in cunning.json `relic.odds` of a curio come on far out, a great flood's wrack found, the
// deepest level first reached and a grave robbed of its goods, and at most one every `gap` days.
// It is one of items.json's artifact kinds, in one of its forms, kept by whoever found it if grown
// and of the valley, else by the store; when its holder dies it goes to the store. Its gifts are
// read through entity `relic.ts`; its costs and the gift it may wake, `relicost.ts`.
import { list, TICKS_PER_DAY, type EntityRow, type RelicSource } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { bodyOf } from '../health/index.ts';
import { addEntity, personOf, type Schemas } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';

export const RELIC_TABLES: Schemas = {
  /** An old thing found: its items.json `kind` and `form`, who holds it (0 the store), the line
   * that found it and its `source`; `since` the tick its holder took it; the season keys its envy
   * and its theft last fired (`envied`, `stolen`); its costs fired and the last one's line; the
   * line of the gift it woke (once, 0 none). */
  relic: {
    ...{ kind: 'text', form: 'text', holder: 'entity', line: 'event', source: 'text' },
    ...{ since: 'int', envied: 'int', stolen: 'int', costs: 'count', costLine: 'event' },
    woke: 'event',
  },
};

export const relicsOf = (ctx: { world: SystemContext['world'] }): EntityRow[] =>
  ctx.world.entities['relic'] ?? [];

/** Whether `p` may keep an old thing: alive, grown and of the valley (not a guest). */
export const keeps = (ctx: SystemContext, p: EntityRow | undefined): p is EntityRow =>
  !!p &&
  p['status'] === 'alive' &&
  !((p['guest'] as number) > 0) &&
  grown(ctx.world, ctx.content, p);

/** The source an event is, and who came on it; undefined for any other line. */
function sourceOf(
  ctx: SystemContext,
  e: SystemContext['world']['log'][number],
): { source: RelicSource; by: number } | undefined {
  const { world, content } = ctx;
  const by = e.actors[0] ?? 0;
  if (e.type === 'land.curio') return { source: 'curio', by };
  if (e.type === 'land.found' && e.data['kind'] === content.seasons.living.finds.kind)
    return { source: 'wrack', by };
  if (e.type === 'defy.robbed') return { source: 'grave', by };
  if (
    e.type === 'map.levelReached' &&
    e.data['level'] === content.terrain.generator.aura.deepLevel
  ) {
    const cause = world.log.find((c) => c.id === e.causes[0]);
    return { source: 'deep', by: cause?.actors[0] ?? 0 };
  }
  return undefined;
}

/** Each hour: the lines since the last look; a source may hold an old thing. */
export function findRelics(ctx: SystemContext): void {
  const { world, state } = ctx;
  const log = world.log;
  // A first look (a new world, or one saved before artifacts) starts from now, not the past.
  if (state['relicSeen'] === undefined) state['relicSeen'] = log[log.length - 1]?.id ?? 0;
  const seen = state['relicSeen'];
  let k = log.length;
  while (k > 0 && log[k - 1]!.id > seen) k -= 1;
  for (const e of log.slice(k)) {
    const s = sourceOf(ctx, e);
    if (s) rollRelic(ctx, s.source, s.by, e.id);
  }
  if (log.length) state['relicSeen'] = log[log.length - 1]!.id;
}

/** A source found: 1 in its odds, and not within `gap` days of the last, an old thing. */
function rollRelic(ctx: SystemContext, source: RelicSource, by: number, cite: number): void {
  const { world, content, state } = ctx;
  const r = content.cunning.relic;
  const last = state['relicAt'] ?? 0;
  if (last && world.tick - last < r.gap * TICKS_PER_DAY) return;
  if (ctx.rng().int(r.odds[source]) !== 0) return;
  const kinds = content.items.filter((i) => i.kind === 'artifact');
  if (!kinds.length) return;
  const def = ctx.rng().pick(kinds);
  const form = ctx.rng().pick(def.forms?.length ? def.forms : [def.name]);
  const p = personOf(world, by);
  const holder = keeps(ctx, p) ? p : undefined;
  const line = ctx.emit('relic.found', {
    causes: [cite],
    actors: holder ? [holder.id] : [],
    data: {
      where: r.words[source],
      thing: form,
      gift: giftWords(def.effects ?? []),
      keeps: holder ? ` ${holder['name'] as string} keeps it.` : ' It goes to the store.',
    },
  });
  addEntity(world, 'relic', {
    ...{ kind: def.id, form, holder: holder?.id ?? 0, line, source, since: world.tick },
    ...{ envied: -1, stolen: -1, costs: 0, costLine: 0, woke: 0 },
  });
  state['relicAt'] = world.tick;
}

/** "a strong arm in a fight and perception +1", from items.json effects. */
function giftWords(
  effects: readonly { kind: string; value?: number; attribute?: string; bonus?: number }[],
) {
  const words = effects.map((e) =>
    e.kind === 'combat'
      ? `a blow ${e.value ?? 1} step${(e.value ?? 1) === 1 ? '' : 's'} surer in a fight`
      : e.kind === 'power'
        ? `a Gifted's power ${e.bonus ?? 0} greater`
        : `${e.attribute ?? ''} ${e.bonus ?? 0} greater`,
  );
  return words.length ? list(words) : 'nothing anyone can see';
}

/** Hourly: an old thing whose holder died, left or is no longer one who may keep it goes to the
 * store, with a line citing their death where there is one. */
export function storeRelics(ctx: SystemContext): void {
  const { world } = ctx;
  for (const r of relicsOf(ctx)) {
    if (!r['holder']) continue;
    const p = personOf(world, r['holder'] as number);
    const kept: boolean = keeps(ctx, p);
    if (kept) continue;
    const died = (p && (bodyOf(world, p.id)?.['died'] as number)) || 0;
    ctx.emit('relic.stored', {
      causes: [died || (r['costLine'] as number) || (r['line'] as number)].filter((l) => l > 0),
      actors: p ? [p.id] : [],
      data: { name: (p?.['name'] as string) ?? 'its keeper', thing: r['form'] as string },
    });
    Object.assign(r, { holder: 0, since: world.tick });
  }
}
