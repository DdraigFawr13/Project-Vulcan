// Raising decision cards (Phase 8P Slice 2, V-390, V-392): each minute the new ledger lines are read
// for the lines a card kind answers, whatever the player's stop settings (PLAY_PASS "Settled by
// the spec checks": a secret dark path makes no stop, so its card comes from `dark.opened`). A card
// is raised only when a plate other than Say nothing would act. A kind rests `rest` days after it
// is raised, and at most one card comes a `week` days, but for the `exempt` kinds (an attack and the
// asks, whose lines pause anyway, so holding them saves no pause and loses the choice); and
// in one minute's batch the `first` kinds (a hungry winter, an attack) go before the rest. A card
// held by those limits is a `held` row and its line stays an ordinary alert. The raised card is a
// `card.raised` line (stop kind Decisions) citing its line, and an `open` row until answered.
import {
  TICKS_PER_DAY,
  type CardKindDef,
  type EngineContent,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { addEntity, tableOf } from '../entity/index.ts';
import { linesAfter } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fieldsOf } from './fields.ts';
import { hasChoice, wordsOf } from './plates.ts';

/** The card kind line `e` raises, if any. */
export function kindFor(content: EngineContent, e: SimEvent): CardKindDef | undefined {
  return content.cards.kinds.find(
    (k) =>
      k.lines.includes(e.type) &&
      Object.entries(k.match ?? {}).every(([key, v]) => String(e.data[key] ?? '').startsWith(v)),
  );
}

/** The person the card is about (its line's first actor), for the row. */
const aboutOf = (e: SimEvent): number => e.actors[0] ?? 0;

/** Whether a card of `kind` may be raised now under the week and rest limits. */
function allowed(world: WorldState, content: EngineContent, kind: string): boolean {
  const c = content.cards;
  const raised = tableOf(world, 'card').filter((r) => r['state'] !== 'held');
  const since = (rows: typeof raised) =>
    rows.length ? world.tick - (rows.at(-1)!['at'] as number) : Infinity;
  if (since(raised.filter((r) => r['kind'] === kind)) < c.rest * TICKS_PER_DAY) return false;
  if (c.exempt.includes(kind)) return true;
  return (
    since(raised.filter((r) => !c.exempt.includes(r['kind'] as string))) >= c.week * TICKS_PER_DAY
  );
}

/** Reads the new lines and raises their cards. */
export function raiseCards(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const fresh = linesAfter(world.log, state['seen'] ?? 0);
  if (!fresh.length) return;
  state['seen'] = fresh.at(-1)!.id;
  const first = content.cards.first;
  const rank = (k: CardKindDef) => (first.includes(k.id) ? first.indexOf(k.id) : first.length);
  const found = fresh
    .map((e) => ({ e, def: kindFor(content, e) }))
    .filter((x): x is { e: SimEvent; def: CardKindDef } => !!x.def)
    .sort((a, b) => rank(a.def) - rank(b.def) || a.e.id - b.e.id);
  for (const { e, def } of found) raise(ctx, def, e);
}

/** One card: raised and told, or held. */
function raise(ctx: SystemContext, def: CardKindDef, e: SimEvent): void {
  const { world, content } = ctx;
  const fields = fieldsOf(world, content, e);
  const words = wordsOf(world, content, def, e, fields);
  if (!hasChoice(words)) return;
  const row = { kind: def.id, line: e.id, at: world.tick, about: aboutOf(e), plate: '', answer: 0 };
  if (!allowed(world, content, def.id)) {
    addEntity(world, 'card', { ...row, state: 'held', raised: 0 });
    return;
  }
  const raised = ctx.emit('card.raised', {
    causes: [e.id],
    actors: e.actors.slice(0, 1),
    data: { kind: def.id, title: words.title },
  });
  addEntity(world, 'card', { ...row, state: 'open', raised });
}

/** Open cards left `open` days lapse, unanswered (a headless run, or a card nobody saw). */
export function lapseCards(world: WorldState, content: EngineContent): void {
  for (const r of tableOf(world, 'card'))
    if (
      r['state'] === 'open' &&
      world.tick - (r['at'] as number) >= content.cards.open * TICKS_PER_DAY
    )
      r['state'] = 'lapsed';
}
