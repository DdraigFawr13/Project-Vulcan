// Phase 8P Slice 2 (V-390, V-392): a card is raised from its line whatever the stop settings, with
// only the plates that would change something; no choice's command names a person to do a task;
// the limits hold a second card of a kind within a season but never an attack; hearing a secret at
// the moot lets the valley know the path by its usual test; an answer is kept and told once.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  cardSystem,
  createSim,
  createWorld,
  darkSystem,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { tablesProblem } from '../entity/index.ts';
import { contextFor } from '../sim/system.ts';
import { addAsk } from '../asks/index.ts';
import { INN_TAVERN } from '../build/index.ts';
import { darkDefs } from '../dark/index.ts';
import { open } from '../dark/open.ts';
import { knowing } from '../dark/watch.ts';
import { decree } from '../law/index.ts';
import { chooseCard, feudActs, hearSecret } from './act.ts';
import { raiseCards } from './raise.ts';
import { cardOf, heldLine, openCards } from './view.ts';

type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const LEVERS = ['setLaw', 'setStock', 'takeAsk', 'letStand', 'setBuild', 'hearSecret'];

function valley() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  const ctx = contextFor(w, sim, cardSystem);
  const [a] = living(w) as [EntityRow];
  return { sim, w, ctx, a };
}

const command = (w: World, kind: string, data: Record<string, string | number>) => ({
  tick: w.tick,
  asked: w.tick,
  seq: 0,
  kind,
  data,
});

/** A quack's path opened in secret for `a`, as the dark system writes it. */
function quack(v: ReturnType<typeof valley>) {
  const { w, ctx, a } = v;
  const line = ctx.emit('dark.opened', {
    actors: [a.id],
    data: { name: a['name'] as string, path: 'quack', sign: 'x', how: '', why: 'y', secret: '' },
  });
  addEntity(w, 'path', {
    ...{ person: a.id, path: 'quack', stage: 0, since: w.tick, line, opened: line, how: 'history' },
    ...{ fed: 0, feedLine: 0, known: 0, seen: 0, rich: 0, ended: 0, end: '', about: 0 },
  });
  return line;
}

describe('decision cards', () => {
  it('raises a secret path as a card, citing its line, with plates that would act', () => {
    const v = valley();
    const line = quack(v);
    raiseCards(v.ctx);
    const [row] = openCards(v.w);
    const [raised] = lines(v.w, 'card.raised');
    expect(raised?.causes).toEqual([line]);
    const card = cardOf(v.w, content, row!)!;
    expect(card.title).toBe(`${v.a['name'] as string} turns to false cures`);
    expect(card.plates.map((p) => p.id)).toContain('moot');
    expect(card.plates.at(-1)).toMatchObject({ id: 'none', name: 'Say nothing' });
    expect(card.plates.at(-1)!.command).toBeUndefined();
    expect(tablesProblem(v.w, createSim(content).tables)).toBeUndefined();
  });

  it('gives no choice a command that names a person to do a task', () => {
    for (const k of content.cards.kinds)
      for (const p of k.plates)
        expect([
          'law',
          'stock',
          'ask',
          'grant',
          'stand',
          'build',
          'half',
          'secret',
          'bell',
          'caves',
          'cairns',
          'lay',
          'bounty',
          undefined,
        ]).toContain(p.lever);
    const v = valley();
    quack(v);
    v.ctx.emit('card.winter', { data: { food: 10, mouths: 5, days: 2, harvest: 200 } });
    raiseCards(v.ctx);
    for (const row of openCards(v.w))
      for (const p of cardOf(v.w, content, row)!.plates.filter((x) => x.command)) {
        expect(LEVERS).toContain(p.command!.kind);
        expect(Object.keys(p.command!.data)).not.toContain('person');
      }
  });

  it('rests a kind a season and holds a card within the week, but never an attack', () => {
    const v = valley();
    const winter = () =>
      v.ctx.emit('card.winter', { data: { food: 1, mouths: 5, days: 0, harvest: 9 } });
    winter();
    raiseCards(v.ctx);
    v.w.tick += 2 * TICKS_PER_DAY;
    winter();
    v.ctx.emit('wild.attacked', {
      actors: [v.a.id],
      data: { species: 'wolf', name: v.a['name'] as string, why: 'x', fight: '', bitten: '' },
    });
    raiseCards(v.ctx);
    const rows = v.w.entities['card']!;
    expect(rows.map((r) => [r['kind'], r['state']])).toEqual([
      ['winter', 'open'],
      ['winter', 'held'],
      ['attack', 'open'],
    ]);
    // The held one's line is known by it, so the page can alert it (V-406).
    expect(rows.map((r) => heldLine(v.w, r['line'] as number))).toEqual([false, true, false]);
  });

  it('says plainly what each dark path comes to, on its line and its card, and what led to it', () => {
    for (const def of darkDefs(content)) {
      const v = valley();
      const why = { pass: true, score: 0, word: 'passed over', skill: '', cite: 0 };
      open(v.ctx, def, v.a, [why], 'history');
      const [line] = lines(v.w, 'dark.opened');
      const means = String(line!.data['means']);
      expect(means, def.id).toMatch(/^[A-Z][^{}]+\.$/);
      expect(line!.data['secret']).toBe(` ${means} Secret: nobody knows yet.`);
      raiseCards(v.ctx);
      // A path with no tale of being seen has nothing to be heard, so no card.
      if (!content.tales.tales.some((t) => t.id === `${def.id}-seen`)) continue;
      const { body } = cardOf(v.w, content, openCards(v.w)[0]!)!;
      expect(body, def.id).toContain(`. ${means} What led to it: passed over. `);
      expect(body).toMatch(/Nobody else knows\. The moot is where/);
    }
  });

  it('lets the moot hear a secret, which the valley then knows by its usual test', () => {
    const v = valley();
    quack(v);
    raiseCards(v.ctx);
    const [row] = openCards(v.w);
    const plate = cardOf(v.w, content, row!)!.plates.find((p) => p.id === 'moot')!;
    const cause = v.ctx.emit('command.applied', { data: { kind: 'hearSecret' } });
    const hear = command(v.w, 'hearSecret', plate.command!.data as Record<string, number>);
    hearSecret(v.ctx, hear, cause);
    // Heard once: a second command before the valley's daily test finds nothing left to hear.
    hearSecret(v.ctx, hear, cause);
    expect(lines(v.w, 'card.heard')).toHaveLength(1);
    expect(lines(v.w, 'command.refused')).toHaveLength(1);
    knowing(contextFor(v.w, createSim(content), darkSystem));
    expect(lines(v.w, 'dark.known')[0]?.actors).toEqual([v.a.id]);
    chooseCard(v.ctx, command(v.w, 'chooseCard', { card: row!.id, plate: 'moot' }), cause);
    chooseCard(v.ctx, command(v.w, 'chooseCard', { card: row!.id, plate: 'none' }), cause);
    expect(row!['plate']).toBe('moot');
    expect(lines(v.w, 'card.chosen')).toHaveLength(1);
    expect(lines(v.w, 'card.chosen')[0]!.data['words']).toContain(
      'you chose "Have it heard at the moot"',
    );
    expect(lines(v.w, 'command.refused')).toHaveLength(2);
  });

  it('takes only a plate the card offered, and nothing once it has lapsed', () => {
    const v = valley();
    quack(v);
    raiseCards(v.ctx);
    const [row] = openCards(v.w);
    const cause = v.ctx.emit('command.applied', { data: { kind: 'chooseCard' } });
    chooseCard(v.ctx, command(v.w, 'chooseCard', { card: row!.id, plate: 'gate' }), cause);
    row!['state'] = 'lapsed';
    chooseCard(v.ctx, command(v.w, 'chooseCard', { card: row!.id, plate: 'none' }), cause);
    expect(lines(v.w, 'card.chosen')).toHaveLength(0);
    expect(lines(v.w, 'command.refused')).toHaveLength(2);
  });

  it('opens an ask with a capital and says when it is wanted, and one stranger asks for a bed', () => {
    const seen = (type: string, data: Record<string, string>) => {
      const v = valley();
      const line = v.ctx.emit(type, { data });
      const what = data['what']!;
      const asker = data['names'] ?? 'the shrine of Weeping Elm';
      const ask = {
        source: 'faith',
        asker,
        what,
        count: 1,
        good: 'candles',
        cite: line,
        line,
        due: 0,
      };
      addAsk(v.ctx, ask);
      raiseCards(v.ctx);
      const { title, body } = cardOf(v.w, content, openCards(v.w).at(-1)!)!;
      return [title, body];
    };
    const shrine = { priest: 'Ann', title: 'priest', faith: 'the Elm', what: 'ten candles' };
    expect(seen('faith.asked', shrine)).toEqual([
      'The shrine of Weeping Elm asks for ten candles',
      'It is wanted by the next harvest home.',
    ]);
    const guest = (names: string, s: string) =>
      seen('guest.asked', { names, s, what: 'a bed for the season' })[0];
    expect(guest('Orcan of Toraighboll', 's')).toBe('Orcan of Toraighboll asks for a bed');
    expect(guest('Orcan and Muirne', '')).toBe('Orcan and Muirne ask for a bed');
  });

  /** A feud's turning point, then its hour `days` later; the lines it acted with. */
  function feudOn(v: ReturnType<typeof valley>) {
    const [a, b] = living(v.w) as [EntityRow, EntityRow];
    const line = v.ctx.emit('turning.point', {
      actors: [a.id, b.id],
      data: { kind: 'feud', what: 'the feud' },
    });
    raiseCards(v.ctx);
    const { days, hour } = content.cards.feud;
    // The day's ledger is sealed long before the act: the line is no longer in the log.
    v.w.log = v.w.log.filter((e) => e.id !== line);
    v.w.tick += (days - 1) * TICKS_PER_DAY;
    feudActs(v.ctx);
    const acted = () => [...lines(v.w, 'card.feudDry'), ...lines(v.w, 'tavern.brawled')];
    expect(acted()).toHaveLength(0);
    for (let h = 0; h < 72 && acted().length === 0; h += 1) {
      v.w.tick += 60;
      feudActs(v.ctx);
    }
    expect(Math.floor(acted()[0]!.tick / 60) % 24).toBe(hour);
    // Once only.
    v.w.tick += TICKS_PER_DAY;
    feudActs(v.ctx);
    expect(acted()).toHaveLength(1);
    return { line, act: acted()[0]! };
  }

  /** A standing tavern with one cask holding `cups` of ale. */
  function tavern({ w }: ReturnType<typeof valley>, cups: number) {
    const line = w.begunEvent;
    const at = { x: 1, y: 1, z: 0 };
    const house = addEntity(w, 'house', {
      ...{ ...at, w: 5, h: 5, state: 'built', inn: INN_TAVERN, line },
    });
    addEntity(w, 'tavern', { house, name: 'The Ram', line, keeper: 0, kept: 0, noGrain: 0 });
    const piece = addEntity(w, 'furniture', { ...at, kind: 'ale-cask', state: 'built', line });
    addEntity(w, 'keg', { piece, drink: 'ale', cups, ready: w.tick, line });
  }

  it('brings a feud to blows on its day at its hour where the tavern has ale to pour', () => {
    const v = valley();
    tavern(v, 20);
    const { line, act } = feudOn(v);
    expect([act.type, act.causes]).toEqual(['tavern.brawled', [line]]);
    expect(v.w.entities['crime'] ?? []).toHaveLength(0);
  });

  it("has a feud's blows heard at the moot where the Punishment law punishes them", () => {
    const v = valley();
    tavern(v, 20);
    decree(v.ctx, 'punishment', 'fine', v.w.begunEvent);
    const { act } = feudOn(v);
    const [a, b] = act.actors;
    expect(v.w.entities['crime']).toMatchObject([
      { person: a, act: 'brawled', deed: act.id, saw: [b], victim: b },
      { person: b, act: 'brawled', deed: act.id, saw: [a], victim: a },
    ]);
  });

  it('keeps a feud from blows at a dry tavern, citing the ale level, or with no tavern', () => {
    const v = valley();
    tavern(v, 0);
    const { line, act } = feudOn(v);
    const ale = v.w.entities['stock']!.find((r) => r['good'] === 'ale')!['line'] as number;
    expect([act.type, act.causes]).toEqual(['card.feudDry', [line, ale]]);
    expect(act.data['dry']).toBe(content.cards.feud.dry);
    const bare = feudOn(valley());
    expect([bare.act.type, bare.act.causes]).toEqual(['card.feudDry', [bare.line]]);
    expect(bare.act.data['dry']).toBe(content.cards.feud.none);
  });
});
