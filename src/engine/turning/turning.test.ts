// 6U Slice 6 done-when (V-285 q4 to q6): every turning point cites a cause line already in the
// ledger; with nothing to draw from, nothing turns; the elder's death brings one at once; at the
// hour of a calm day, by the storyteller's odds (V-380 q5), once enough has happened (V-331), at
// most two a year; the feud marks two households;
// the storyteller's push is a turning point and no longer fires on its own; a kind is a content
// entry (V-318).
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  clockAt,
  createSim,
  createWorld,
  colonyRow,
  emit,
  grown,
  householdOf,
  nearestPath,
  templatesOf,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
} from '../index.ts';
import { openDay } from '../dark/open.ts';
import { darkSystem } from '../dark/system.ts';
import { askOf } from '../colony/index.ts';
import { addMemory } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { turningSystem } from './system.ts';

type World = ReturnType<typeof createWorld>;
const T = content.colony.turning;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const adults = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive' && grown(w, content, p));

/** Content whose only turning point is `kind`, drawn after any one recap line (the world's
 * begun line is one) on any calm day, so a draw is certain. */
const only = (kind: string, lines = 1): EngineContent => ({
  ...content,
  storyteller: { ...content.storyteller, turning: { perYear: 336 } },
  colony: {
    ...content.colony,
    turning: {
      ...T,
      heap: { ...T.heap, lines },
      kinds: T.kinds.filter((k) => k.id === kind),
    },
  },
});

/** Ticks to the next day's turning hour. */
function toTurnHour(w: World): void {
  const day = TICKS_PER_DAY;
  w.tick = (Math.floor(w.tick / day) + 1) * day + T.hour * 60;
  expect(clockAt(w.tick, content.calendar).hour).toBe(T.hour);
}

/** Two grown-ups of different households who came to blows: a feud's cause line. */
function blows(w: World, sim: ReturnType<typeof createSim>): [EntityRow, EntityRow, number] {
  const [a, b] = adults(w);
  const apart = adults(w).find((q) => !householdOf(w, a!.id).includes(q.id));
  const other = apart ?? b!;
  const line = emit(w, templatesOf(sim.content.events), 'defy.brawled', {
    actors: [a!.id, other.id],
    data: { name: 'a', other: 'b', days: 'x', why: 'y' },
  });
  return [a!, other, line];
}

describe('turning points', () => {
  it('nothing to draw from, nothing turns', () => {
    const sim = createSim(only('feud'));
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, turningSystem);
    toTurnHour(w);
    turningSystem.run!(ctx);
    expect(lines(w, 'turning.point')).toEqual([]);
  });

  it('a feud from blows in the last year marks both households, then waits out a quiet spell', () => {
    const sim = createSim(only('feud'));
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, turningSystem);
    const [a, b, cause] = blows(w, sim);
    toTurnHour(w);
    turningSystem.run!(ctx);
    const [tp] = lines(w, 'turning.point');
    expect([tp!.data['kind'], tp!.causes]).toEqual(['feud', [cause]]);
    const feud = (p: EntityRow, about: EntityRow) =>
      (w.entities['memory'] ?? []).some(
        (m) => m['person'] === p.id && m['memory'] === T.feud && m['about'] === about.id,
      );
    expect([feud(a, b), feud(b, a)]).toEqual([true, true]);
    // New blows the next day: too soon. Past the quiet spell: the next.
    blows(w, sim);
    toTurnHour(w);
    turningSystem.run!(ctx);
    expect(lines(w, 'turning.point')).toHaveLength(1);
    w.tick += content.storyteller.quiet.days * TICKS_PER_DAY - 2 * TICKS_PER_DAY;
    toTurnHour(w);
    blows(w, sim);
    turningSystem.run!(ctx);
    expect(lines(w, 'turning.point')).toHaveLength(2);
  });

  it('waits for enough to have happened since the last, not for a date (V-331)', () => {
    // The lines a recap tells from the founding, and two fights more.
    const told = new Set(content.events.filter((e) => (e.importance ?? 0) >= 3).map((e) => e.id));
    const founded = allLines(createWorld(createSim(content), 'anvil')).filter((e) =>
      told.has(e.type),
    ).length;
    const sim = createSim(only('feud', founded + 2));
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, turningSystem);
    blows(w, sim);
    toTurnHour(w);
    turningSystem.run!(ctx);
    expect(lines(w, 'turning.point')).toEqual([]);
    blows(w, sim);
    toTurnHour(w);
    turningSystem.run!(ctx);
    expect(lines(w, 'turning.point')).toHaveLength(1);
    expect(ctx.state['heap']).toBe(0);
  });

  it("the elder's death brings one at once, citing it", () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'anvil');
    const elder = adults(w)[0]!.id;
    colonyRow(w)!['elder'] = elder;
    const ctx = contextFor(w, sim, turningSystem);
    turningSystem.run!(ctx);
    const died = emit(w, templatesOf(content.events), 'health.died', {
      actors: [elder],
      data: { name: 'x', where: 'here', cause: '' },
    });
    turningSystem.run!(ctx);
    const [tp] = lines(w, 'turning.point');
    expect([tp!.data['kind'], tp!.causes]).toEqual(['elder', [died]]);
  });

  it('the push waits for its turning point, then starts whoever comes closest', () => {
    const quiet = { ...content.callings, dark: { ...content.callings.dark, luck: 0 } };
    const sim = createSim({ ...only('path'), callings: quiet });
    const w = createWorld(sim, 'anvil');
    const [p, q] = adults(w);
    // One test short of the jealous rival's opening: beaten twice, but steady.
    addMemory(contextFor(w, sim, darkSystem), p!.id, 'contest-rival', w.begunEvent, q!.id);
    addEntity(w, 'trait', { person: p!.id, trait: 'steady' });
    const near = nearestPath(w, sim.content);
    expect(near).toBeDefined();
    // A hundred quiet days: the old push would have fired.
    w.tick += 100 * TICKS_PER_DAY;
    openDay(contextFor(w, sim, darkSystem));
    expect(lines(w, 'dark.opened')).toEqual([]);
    toTurnHour(w);
    turningSystem.run!(contextFor(w, sim, turningSystem));
    const [opened] = lines(w, 'dark.opened');
    const [tp] = lines(w, 'turning.point');
    expect([opened!.actors, tp!.data['kind'], tp!.causes]).toEqual([
      [near!.p.id],
      'path',
      [opened!.id],
    ]);
  });

  it("the lord's hard year joins a faction already asking the same step, held a year", () => {
    const sim = createSim(only('lord'));
    const w = createWorld(sim, 'anvil/1');
    const t = content.colony.troubles.kinds.find((k) => k.id === 'lord')!;
    addEntity(w, 'law', { law: 'lord', setting: 'loyal', line: 0, changed: 0 });
    const ask = askOf(w, content, t)!;
    const [a, b, c] = adults(w);
    const id = addEntity(w, 'faction', {
      ...{ law: ask.def.id, setting: 'x', name: 'The Full Sack', members: [a!.id], line: 1 },
      ...{ since: w.tick, asks: ask.asks, state: 'open', holds: 0 },
    });
    const felt = emit(w, templatesOf(content.events), 'colony.trouble', {
      actors: [b!.id, c!.id],
      data: { kind: 'lord', share: 'x', trouble: 'y', names: 'z', answer: '' },
    });
    toTurnHour(w);
    turningSystem.run!(contextFor(w, sim, turningSystem));
    const [tp] = lines(w, 'turning.point');
    expect([tp?.data['kind'], tp?.causes]).toEqual(['lord', [felt]]);
    const f = w.entities['faction']!.find((r) => r.id === id)!;
    expect([...(f['members'] as number[])].sort()).toEqual([a!.id, b!.id, c!.id].sort());
    expect(f['holds']).toBe(w.tick + T.lordHold * TICKS_PER_DAY);
    expect(w.entities['faction']).toHaveLength(1);
    // Each newcomer to the faction gets a line citing it and the turning point (V-318).
    const joined = lines(w, 'colony.joined');
    expect(joined.map((l) => l.actors[0]).sort()).toEqual([b!.id, c!.id].sort());
    for (const l of joined) expect(l.causes).toEqual([1, tp!.id]);
  });

  it('a new kind is a content entry: a hard winter of the cold alone (V-318)', () => {
    const hard = T.kinds.find((k) => k.id === 'hard')!;
    const winter = { ...hard, id: 'bitter-winter', weight: 1, troubles: ['cold'] };
    const sim = createSim({
      ...content,
      storyteller: { ...content.storyteller, turning: { perYear: 336 } },
      colony: {
        ...content.colony,
        turning: { ...T, heap: { ...T.heap, lines: 1 }, kinds: [winter] },
      },
    });
    const w = createWorld(sim, 'anvil');
    const [a] = adults(w);
    const say = (kind: string) =>
      emit(w, templatesOf(content.events), 'colony.trouble', {
        actors: [a!.id],
        data: { kind, share: 'x', trouble: 'y', names: 'z', answer: '' },
      });
    say('hunger');
    toTurnHour(w);
    turningSystem.run!(contextFor(w, sim, turningSystem));
    expect(lines(w, 'turning.point')).toHaveLength(0);
    const cold = say('cold');
    toTurnHour(w);
    turningSystem.run!(contextFor(w, sim, turningSystem));
    const [tp] = lines(w, 'turning.point');
    expect([tp?.data['kind'], tp?.causes]).toEqual(['bitter-winter', [cold]]);
  });
});
