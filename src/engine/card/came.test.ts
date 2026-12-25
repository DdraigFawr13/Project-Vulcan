// Phase 8P Slice 3 (V-395): what a choice sets in motion cites it, and what came of it is followed.
// The lever sent with a card names it, so its line cites the choice and "why?" walks from the
// valley knowing a heard secret back to the card; a result is counted for its choice and its law,
// the first of its kind kept; talk carries nothing on; a law set again by someone else ends the
// choice's run there, and its law's count starts again.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  cardSystem,
  createSim,
  createWorld,
  step,
  submitCommand,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { recordOf } from '../log/index.ts';
import { contextFor } from '../sim/system.ts';
import { followCame, pruneCame } from './came.ts';
import { choicesOf, firstsOf, lawResults } from './results.ts';
import { cardOf, openCards } from './view.ts';

type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');

function valley() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  step(w, sim, 60);
  return { sim, w, ctx: contextFor(w, sim, cardSystem) };
}

/** A card raised by a winter outlook, answered with its first plate that acts, and the lever. */
function answered(v: ReturnType<typeof valley>, plateId?: string) {
  v.ctx.emit('card.winter', { data: { food: 1, mouths: 5, days: 0, harvest: 90 } });
  step(v.w, v.sim, 1);
  const [row] = openCards(v.w) as [EntityRow];
  const plate = cardOf(v.w, content, row)!.plates.find((p) =>
    plateId ? p.id === plateId : p.command,
  )!;
  submitCommand(v.w, {
    tick: v.w.tick + 1,
    kind: 'chooseCard',
    data: { card: row.id, plate: plate.id },
  });
  if (plate.command)
    submitCommand(v.w, {
      tick: v.w.tick + 1,
      kind: plate.command.kind,
      data: { ...plate.command.data, card: row.id },
    });
  step(v.w, v.sim, 1);
  return row;
}

describe('what came of it', () => {
  it("cites the choice from its lever's line, and from the valley knowing a heard secret", () => {
    const v = valley();
    const [a] = living(v.w) as [EntityRow];
    const opened = v.ctx.emit('dark.opened', {
      actors: [a.id],
      data: { name: a['name'] as string, path: 'quack', sign: 'x', how: '', why: 'y', secret: '' },
    });
    addEntity(v.w, 'path', {
      ...{ person: a.id, path: 'quack', stage: 0, since: v.w.tick, line: opened, opened, how: '' },
      ...{ fed: 0, feedLine: 0, known: 0, seen: 0, rich: 0, ended: 0, end: '', about: 0 },
    });
    step(v.w, v.sim, 1);
    const [row] = openCards(v.w) as [EntityRow];
    const plate = cardOf(v.w, content, row)!.plates.find((p) => p.id === 'moot')!;
    submitCommand(v.w, {
      tick: v.w.tick + 1,
      kind: 'chooseCard',
      data: { card: row.id, plate: 'moot' },
    });
    submitCommand(v.w, {
      tick: v.w.tick + 1,
      kind: 'hearSecret',
      data: { ...(plate.command!.data as Record<string, number>), card: row.id },
    });
    step(v.w, v.sim, 2 * TICKS_PER_DAY);
    const [chosen] = lines(v.w, 'card.chosen');
    const [heard] = lines(v.w, 'card.heard');
    const applied = recordOf(v.w, heard!.causes[0]!)!;
    expect(applied.type).toBe('command.applied');
    expect('causes' in applied && applied.causes).toEqual([chosen!.id]);
    const [known] = lines(v.w, 'dark.known');
    expect(known!.causes[0]).toBe(heard!.id);
    const [choice] = choicesOf(v.w, content);
    expect(choice).toMatchObject({ card: row.id, said: false, line: chosen!.id });
    expect(choice!.came).toBeGreaterThan(0);
    expect(firstsOf(v.w, content).get(known!.id)?.card).toBe(row.id);
  });

  it("counts a result for its choice and its law, carries nothing on through talk, and ends at the law's next setting", () => {
    const v = valley();
    const row = answered(v, 'short');
    const [set] = lines(v.w, 'law.set').slice(-1);
    expect(set!.data['setting']).toBe('Short rations');
    const [a, b] = living(v.w) as [EntityRow, EntityRow];
    const pair = { a: a['name'] as string, b: b['name'] as string, dry: 'it is dry' };
    followCame(v.ctx);
    const came = choicesOf(v.w, content)[0]!.came;
    const count = lawResults(v.w, content, 'rations').count;
    const dry = v.ctx.emit('card.feudDry', { causes: [set!.id], actors: [a.id, b.id], data: pair });
    // A telling carries nothing on: a line that cites only it is no result.
    const told = v.ctx.emit('tale.told', { causes: [set!.id], actors: [a.id], data: tale(a, b) });
    v.ctx.emit('card.feudDry', { causes: [told], actors: [a.id, b.id], data: pair });
    followCame(v.ctx);
    expect(choicesOf(v.w, content)[0]!.came).toBe(came + 1);
    expect(lawResults(v.w, content, 'rations').count).toBe(count + 1);
    expect(lawResults(v.w, content, 'rations').lines).toContain(dry);
    // Set again by the player: the choice stops there, the law's count starts again.
    submitCommand(v.w, {
      tick: v.w.tick + 1,
      kind: 'setLaw',
      data: { law: 'rations', setting: 'full' },
    });
    step(v.w, v.sim, 2);
    v.ctx.emit('card.feudDry', { causes: [set!.id], actors: [a.id, b.id], data: pair });
    followCame(v.ctx);
    expect(choicesOf(v.w, content)[0]!.undone).toBeGreaterThan(0);
    expect(choicesOf(v.w, content)[0]!.came).toBe(came + 1);
    expect(lawResults(v.w, content, 'rations').count).toBe(0);
    expect(row['state']).toBe('answered');
  });

  it("keeps a standing law's answers past the year's turn, and counts no refused order", () => {
    const v = valley();
    answered(v, 'short');
    const answer = lines(v.w, 'law.answered').at(-1)!;
    const [a, b] = living(v.w) as [EntityRow, EntityRow];
    const pair = { a: a['name'] as string, b: b['name'] as string, dry: 'it is dry' };
    v.w.tick += 336 * TICKS_PER_DAY;
    pruneCame(v.ctx);
    const count = lawResults(v.w, content, 'rations').count;
    v.ctx.emit('card.feudDry', { causes: [answer.id], actors: [a.id], data: pair });
    followCame(v.ctx);
    expect(lawResults(v.w, content, 'rations').count).toBe(count + 1);
    const set = lines(v.w, 'law.set').at(-1)!;
    v.ctx.emit('command.refused', { causes: [set.id], data: { kind: 'setLaw', reason: 'x' } });
    followCame(v.ctx);
    expect(lawResults(v.w, content, 'rations').count).toBe(count + 1);
  });

  it('follows Say nothing from the event itself', () => {
    const v = valley();
    answered(v, 'none');
    const [choice] = choicesOf(v.w, content);
    expect(choice).toMatchObject({ said: true, came: 0 });
    const [a, b] = living(v.w) as [EntityRow, EntityRow];
    const pair = { a: a['name'] as string, b: b['name'] as string, dry: 'it is dry' };
    const dry = v.ctx.emit('card.feudDry', { causes: [choice!.event], actors: [a.id], data: pair });
    followCame(v.ctx);
    expect(choicesOf(v.w, content)[0]).toMatchObject({ came: 1, best: dry });
    expect(firstsOf(v.w, content).size).toBe(0);
  });
});

function tale(a: EntityRow, b: EntityRow): Record<string, string> {
  const e = content.events.find((x) => x.id === 'tale.told')!;
  const slots = [...e.template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
  return Object.fromEntries(slots.map((s) => [s, `${a['name'] as string} ${b['name'] as string}`]));
}
