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
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { dragonAsks, dragonOf } from '../dragon/index.ts';
import { addEntity, tableOf } from '../entity/index.ts';
import { linesAfter } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { aboutOf, fieldsOf } from './fields.ts';
import { hasChoice, wordsOf } from './plates.ts';

/** The card kind line `e` raises, if any. */
export function kindFor(content: EngineContent, e: SimEvent): CardKindDef | undefined {
  return content.cards.kinds.find(
    (k) =>
      k.lines.includes(e.type) &&
      Object.entries(k.match ?? {}).every(([key, v]) => String(e.data[key] ?? '').startsWith(v)),
  );
}

/** Whether a card of `kind` may be raised now under the week and rest limits. */
function allowed(world: WorldState, content: EngineContent, kind: string): boolean {
  const c = content.cards;
  const raised = tableOf(world, 'card').filter((r) => r['state'] !== 'held');
  const since = (rows: typeof raised) =>
    rows.length ? world.tick - (rows.at(-1)!['at'] as number) : Infinity;
  if (c.always.includes(kind)) return true;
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

/** What came of it (Slice 3, `came.ts`): nothing yet, until it is answered. */
const UNFOLLOWED = { chosen: 0, until: 0, undone: 0, undoneYou: 0, came: 0, best: 0, bestAlert: 0 };

/** One card: raised and told, or held. */
function raise(ctx: SystemContext, def: CardKindDef, e: SimEvent): void {
  const { world, content } = ctx;
  noteFeud(world, e);
  const words = wordsOf(world, content, def, e, fieldsOf(world, content, e, def));
  if (!hasChoice(words)) return;
  // The words as offered are kept: the answer tells them, and only an offered plate is taken.
  const offered = JSON.stringify(Object.fromEntries(words.plates.map((p) => [p.id, p.name])));
  const about = aboutOf(def, e);
  const row = { kind: def.id, line: e.id, at: world.tick, about, plate: '', answer: 0, lever: '' };
  const said = { title: words.title, offered, ...UNFOLLOWED };
  if (!allowed(world, content, def.id)) {
    addEntity(world, 'card', { ...row, ...said, state: 'held', raised: 0 });
    return;
  }
  const raised = ctx.emit('card.raised', {
    causes: [e.id],
    actors: about ? [about] : [],
    data: { kind: def.id, title: words.title },
  });
  addEntity(world, 'card', { ...row, ...said, state: 'open', raised });
}

/** A feud's turning point, kept with its two (its line may be sealed by the day it acts). */
function noteFeud(world: WorldState, e: SimEvent): void {
  if (e.type !== 'turning.point' || e.data['kind'] !== 'feud' || e.actors.length < 2) return;
  addEntity(world, 'feud', { line: e.id, a: e.actors[0]!, b: e.actors[1]!, at: e.tick, done: 0 });
}

/** Open cards left `open` days lapse, unanswered (a headless run, or a card nobody saw); a
 * dragon's as soon as it is gone. */
export function lapseCards(world: WorldState, content: EngineContent): void {
  const old = (r: EntityRow) =>
    world.tick - (r['at'] as number) >= content.cards.open * TICKS_PER_DAY;
  for (const r of tableOf(world, 'card'))
    if (
      r['state'] === 'open' &&
      (old(r) || (r['kind'] === 'dragon' && !dragonAsks(dragonOf(world))))
    )
      r['state'] = 'lapsed';
}
