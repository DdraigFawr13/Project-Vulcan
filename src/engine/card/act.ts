// What a card's choice does (Phase 8P Slice 2, V-390, V-392). `chooseCard {card, plate}` keeps the
// answer on the card's row and writes it in the ledger, citing the card: a lever's own command,
// sent beside it, makes the change, and Say nothing is kept too ("the ledger keeps that you
// knew"). `hearSecret {path}` lets the moot hear a dark path: every other living grown-up gets
// the path's own `<path>-seen` tale at the belief level the path's `known` test reads, so the
// valley comes to know it by its usual rule; what follows is the valley's own law. Never a child's
// secret (dark paths never open for a child). The card's own lines: the hungry winter's outlook,
// and a feud's act `feud.days` after its turning point unless the tavern is dry.
import {
  clockAt,
  TICKS_PER_DAY,
  type Command,
  type EntityRow,
  type SimEvent,
} from '../core/index.ts';
import { addEntity, alive, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { daysToHarvest, foodDays, haveOf, storeLasts } from '../goods/index.ts';
import { blows } from '../inn/index.ts';
import { findEvent } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fillCard } from './fields.ts';
import { kindFor } from './raise.ts';
import { wordsOf } from './plates.ts';

const refuse = (ctx: SystemContext, kind: string, reason: string, cause: number): void =>
  void ctx.emit('command.refused', { causes: [cause], data: { kind, reason } });

const lineOf = (ctx: SystemContext, id: number): SimEvent | undefined =>
  findEvent(ctx.world.log, id);

/** `chooseCard {card, plate}`: the answer kept and told. */
export function chooseCard(ctx: SystemContext, command: Command, cause: number): void {
  const { world, content } = ctx;
  const row = tableOf(world, 'card').find((r) => r.id === Number(command.data['card']));
  const e = row && lineOf(ctx, row['line'] as number);
  const def = e && kindFor(content, e);
  const plate = def?.plates.find((p) => p.id === command.data['plate']);
  if (!row || row['state'] === 'held' || row['plate'] || !e || !def || !plate) {
    refuse(ctx, 'chooseCard', 'no such card or choice', cause);
    return;
  }
  const title = wordsOf(world, content, def, e).title;
  const words = plate.lever
    ? `On ${def.name}, ${title}: you chose "${fillCard(plate.name, {})}".`
    : `You knew of ${def.name}, ${title}, and said nothing.`;
  row['plate'] = plate.id;
  row['state'] = 'answered';
  row['answer'] = ctx.emit('card.chosen', {
    causes: [cause, row['raised'] as number].filter((c) => c > 0),
    actors: row['about'] ? [row['about'] as number] : [],
    data: { kind: def.id, plate: plate.id, words },
  });
}

/** `hearSecret {path}`: the moot hears of a dark path, not yet known. */
export function hearSecret(ctx: SystemContext, command: Command, cause: number): void {
  const { world, content } = ctx;
  const row = tableOf(world, 'path').find((r) => r.id === Number(command.data['path']));
  const tale = row && `${row['path'] as string}-seen`;
  const def = row && content.callings.callings.find((c) => c.id === row['path']);
  if (
    !row ||
    !def ||
    row['known'] ||
    row['ended'] ||
    !content.tales.tales.some((t) => t.id === tale)
  ) {
    refuse(ctx, 'hearSecret', 'no secret path', cause);
    return;
  }
  const p = row['person'] as number;
  const name = (tableOf(world, 'person').find((q) => q.id === p)?.['name'] as string) ?? '';
  const others = alive(world).filter((q) => q.id !== p && grown(world, content, q));
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const line = ctx.emit('card.heard', {
    causes: [cause, row['line'] as number].filter((c) => c > 0),
    actors: [p],
    data: { name, known: def.known ?? def.name, n: others.length },
  });
  const words = JSON.stringify({ name, seen: def.stages[0]?.seen?.text ?? '' });
  const story = addEntity(world, 'story', { tale: tale!, event: line, words, about: p, told: 0 });
  const level = content.callings.dark.believe;
  for (const q of others)
    addEntity(world, 'tale', { person: q.id, story, level, teller: 0, line, heard: day, day });
}

/** On the first day of `winter.month`: the store's outlook to the harvest, told when it falls short. */
export function winterOutlook(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const c = clockAt(world.tick, content.calendar);
  const month = content.calendar.monthNames.indexOf(content.cards.winter.month);
  if (c.month !== month || c.day !== 1 || state['winter'] === c.year + 1) return;
  state['winter'] = c.year + 1;
  if (storeLasts(world, content, 0)) return;
  const mouths = alive(world).length;
  const { food, days } = foodDays(world, content, mouths);
  ctx.emit('card.winter', {
    data: { food, mouths, days, harvest: daysToHarvest(world, content) },
  });
}

/** A feud's turning point waits `feud.days`; then, at `feud.hour`, its two come to blows at the
 * tavern unless it is dry (no ale in the valley's store). */
export function feudActs(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const f = content.cards.feud;
  if (clockAt(world.tick, content.calendar).hour !== f.hour) return;
  for (const t of tableOf(world, 'turning')) {
    if (t['kind'] !== 'feud' || t.id <= (state['feud'] ?? 0)) continue;
    if (world.tick - (t['at'] as number) < f.days * TICKS_PER_DAY) continue;
    state['feud'] = t.id;
    act(ctx, t);
  }
}

function act(ctx: SystemContext, t: EntityRow): void {
  const { world, content } = ctx;
  const e = lineOf(ctx, t['line'] as number);
  const [a, b] = (e?.actors ?? []).map((id) => alive(world).find((p) => p.id === id));
  if (!e || !a || !b || !grown(world, content, a) || !grown(world, content, b)) return;
  if (haveOf(world, content, 'ale') > 0) {
    blows(ctx, a, b, [e.id]);
    return;
  }
  ctx.emit('card.feudDry', {
    causes: [e.id],
    actors: [a.id, b.id],
    data: { a: a['name'] as string, b: b['name'] as string },
  });
}
