// What a card's choice does (Phase 8P Slice 2, V-390, V-392). `chooseCard {card, plate}` keeps the
// answer on the card's row and writes it in the ledger, citing the card: a lever's own command,
// sent beside it, makes the change, and Say nothing is kept too ("the ledger keeps that you
// knew"). `hearSecret {path}` lets the moot hear a dark path: every other living grown-up gets
// the path's own `<path>-seen` tale at the belief level the path's `known` test reads, so the
// valley comes to know it by its usual rule; what follows is the valley's own law. Never a child's
// secret (dark paths never open for a child). The card's own lines: the hungry winter's outlook,
// and a feud's act `feud.days` after its turning point unless the tavern is dry.
import { clockAt, TICKS_PER_DAY, type Command, type EntityRow } from '../core/index.ts';
import { charge } from '../defy/index.ts';
import { addEntity, alive, tableOf, entityOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { daysToHarvest, foodDays, stockOf, storeLasts } from '../goods/index.ts';
import { blows, readyKeg, tavernOf } from '../inn/index.ts';
import { refuse, type SystemContext } from '../sim/index.ts';
import { newStory, taleDef } from '../tales/index.ts';
import type { Fields } from './words.ts';
import { followChoice } from './came.ts';
import { secretOpen } from './plates.ts';
import { cardOf } from './view.ts';

/** `chooseCard {card, plate}`: the answer kept and told, for an open card and a plate it offered. */
export function chooseCard(ctx: SystemContext, command: Command, cause: number): void {
  const { world, content } = ctx;
  const row = entityOf(world, 'card', Number(command.data['card']) as number);
  const def = row && content.cards.kinds.find((k) => k.id === row['kind']);
  const offered = JSON.parse((row?.['offered'] as string | undefined) || '{}') as Fields;
  const id = String(command.data['plate'] ?? '');
  const plate = def?.plates.find((p) => p.id === id && offered[id] !== undefined);
  if (!row || row['state'] !== 'open' || !def || !plate) {
    refuse(ctx, 'chooseCard', 'no such card or choice', cause);
    return;
  }
  const title = row['title'] as string;
  // The lever's command kind, so only that command, sent with the choice, cites it (`cites`).
  row['lever'] = cardOf(world, content, row)?.plates.find((p) => p.id === id)?.command?.kind ?? '';
  const words = plate.lever
    ? `On ${def.name}, ${title}: you chose "${offered[id]}".`
    : `You knew of ${def.name}, ${title}, and said nothing.`;
  row['plate'] = plate.id;
  row['state'] = 'answered';
  row['answer'] = ctx.emit('card.chosen', {
    causes: [cause, row['raised'] as number].filter((c) => c > 0),
    actors: row['about'] ? [row['about'] as number] : [],
    data: { kind: def.id, plate: plate.id, words },
  });
  // What comes of it is followed from the choice, or for Say nothing from the event itself.
  followChoice(ctx, row, plate.lever ? (row['answer'] as number) : (row['line'] as number));
}

/** `hearSecret {path}`: the moot hears of a grown-up's dark path, not yet known or heard. */
export function hearSecret(ctx: SystemContext, command: Command, cause: number): void {
  const { world, content } = ctx;
  const row = entityOf(world, 'path', Number(command.data['path']) as number);
  const def = row && content.callings.callings.find((c) => c.id === row['path']);
  const p = row && alive(world).find((q) => q.id === row['person']);
  if (!row || !def || !p || !grown(world, content, p) || !secretOpen(world, content, row)) {
    refuse(ctx, 'hearSecret', 'no secret path', cause);
    return;
  }
  const tale = `${row['path'] as string}-seen`;
  const name = p['name'] as string;
  const others = alive(world).filter((q) => q.id !== p.id && grown(world, content, q));
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const line = ctx.emit('card.heard', {
    causes: [cause, row['line'] as number].filter((c) => c > 0),
    actors: [p.id],
    data: { name, known: def.known ?? def.name, n: others.length },
  });
  const words = JSON.stringify({ name, seen: def.stages[0]?.seen?.text ?? '' });
  const level = content.callings.dark.believe;
  // A path with no tale of its own is only known, never told.
  const told = taleDef(content, tale) ?? { id: tale, levels: [] };
  const story = newStory(ctx, told, [line, level], words, p.id).id;
  for (const q of others)
    addEntity(world, 'tale', { person: q.id, story, level, teller: 0, line, heard: day, day });
}

/** On `cards.hour` of the first day of `winter.month`, once a year: the store's outlook to the
 * harvest, told when it falls short, citing the month's line. */
export function winterOutlook(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const c = clockAt(world.tick, content.calendar);
  const month = content.calendar.monthNames.indexOf(content.cards.winter.month);
  if (c.month !== month || c.day !== 1 || c.hour !== content.cards.hour) return;
  if (state['winter'] === c.year + 1) return;
  state['winter'] = c.year + 1;
  if (storeLasts(world, content, 0)) return;
  const mouths = alive(world).length;
  const { food, days } = foodDays(world, content, mouths);
  const began = world.log.findLast((e) => e.type === 'calendar.month');
  ctx.emit('card.winter', {
    causes: began ? [began.id] : [],
    data: { food, mouths, days, harvest: daysToHarvest(world, content) },
  });
}

/** A feud's turning point waits `feud.days`; then, at `feud.hour`, its two come to blows at the
 * tavern unless it is dry (no cask there with a cup to pour) or there is none yet. */
export function feudActs(ctx: SystemContext): void {
  const { world, content } = ctx;
  const f = content.cards.feud;
  if (clockAt(world.tick, content.calendar).hour !== f.hour) return;
  for (const t of tableOf(world, 'feud')) {
    if (t['done'] || world.tick - (t['at'] as number) < f.days * TICKS_PER_DAY) continue;
    t['done'] = 1;
    act(ctx, t);
  }
}

function act(ctx: SystemContext, t: EntityRow): void {
  const { world, content } = ctx;
  const [a, b] = [t['a'], t['b']].map((id) => alive(world).find((p) => p.id === id));
  if (!a || !b || !grown(world, content, a) || !grown(world, content, b)) return;
  const cause = t['line'] as number;
  if (readyKeg(world)) {
    // Each struck the other, and each speaks of it at the moot where the law punishes blows (V-430).
    const line = blows(ctx, a, b, [cause]);
    const lines = { caught: line, deed: line };
    charge(ctx, a, 'brawled', lines, [b], { victim: b.id });
    charge(ctx, b, 'brawled', lines, [a], { victim: a.id });
    return;
  }
  // The dry tavern cites what keeps it dry: the ale's stock level (V-395).
  const stands = !!tavernOf(world);
  const stock = stands ? (stockOf(world, 'ale')?.['line'] as number | undefined) : 0;
  const { dry, none } = content.cards.feud;
  ctx.emit('card.feudDry', {
    causes: [cause, stock ?? 0].filter((c) => c > 0),
    actors: [a.id, b.id],
    data: { a: a['name'] as string, b: b['name'] as string, dry: stands ? dry : none },
  });
}
