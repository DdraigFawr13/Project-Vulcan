// 6U Slice 5 done-when (V-282): a failed ambition's line names what ended it; a clash names both
// people and becomes a rivalry both ways; a turn of life takes one of its own at once; one who dies
// wanting it is named at the burial.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  emit,
  findEvent,
  step,
  templatesOf,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type EntityRow,
} from '../index.ts';
import { addMemory } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { settleLines } from './lines.ts';
import { selfSystem } from './system.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const A = content.self.ambition;
const alive = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const line = (w: World, type: string, fields: Parameters<typeof emit>[3]) =>
  emit(w, templatesOf(content.events), type, fields);
const holds = (w: World, p: EntityRow, memory: string, about: number) =>
  (w.entities['memory'] ?? []).some(
    (m) => m['person'] === p.id && m['memory'] === memory && m['about'] === about,
  );

/** Runs on past the next hour the self system looks at everyone. */
function toSelfHour(w: World): void {
  const at = content.self.hour * TICKS_PER_HOUR + 1;
  const wait = (at - (w.tick % TICKS_PER_DAY) + TICKS_PER_DAY) % TICKS_PER_DAY;
  step(w, sim, wait || TICKS_PER_DAY);
}

/** Gives `p` the open ambition `id`, set by their arrival line. */
function wants(w: World, p: EntityRow, id: string, extra: Record<string, number | string> = {}) {
  addEntity(w, 'ambition', {
    ...{ person: p.id, ambition: id, skill: '', about: 0, line: p['arrived'] as number },
    ...{ since: w.tick, done: 0, ended: 0, failed: '', best: 0, moved: w.tick, losses: 0 },
    ...extra,
  });
  return (w.entities['ambition'] ?? []).at(-1)!;
}

describe('ambitions through life', () => {
  it('gives one up after two years with no step closer, naming what was missing', () => {
    const w = createWorld(sim, 'anvil');
    const p = alive(w)[0]!;
    const row = wants(w, p, 'house', { best: 5, moved: w.tick - A.giveUpDays * TICKS_PER_DAY });
    toSelfHour(w);
    const gave = lines(w, 'self.gaveUp').find((e) => e.actors[0] === p.id)!;
    expect(gave.data['missing']).toMatch(/^no house rose for (him|her)$/);
    expect(gave.causes).toContain(p['arrived']);
    expect([row['failed'], (row['ended'] as number) > 0]).toEqual(['gave-up', true]);
    expect(holds(w, p, A.gaveUp, 0)).toBe(true);
  });

  it('loses the title to the one named master: both named, rivals both ways', () => {
    const w = createWorld(sim, 'anvil');
    const [p, winner] = alive(w) as [EntityRow, EntityRow];
    const row = wants(w, p, 'title', { skill: 'crafting' });
    toSelfHour(w);
    addEntity(w, 'calling', {
      ...{ person: winner.id, calling: 'master', stage: 'held', skill: 'crafting' },
      ...{ title: 'the master carpenter', line: 0, since: w.tick, ended: 0, work: 0, named: '' },
    });
    const taken = line(w, 'calling.taken', {
      actors: [winner.id],
      data: { name: winner['name'] as string, title: 'the master carpenter', why: 'crafting 12' },
    });
    step(w, sim, TICKS_PER_HOUR);
    const lost = lines(w, 'self.lost').find((e) => e.actors[0] === p.id)!;
    expect(lost.causes).toContain(taken);
    expect(lost.actors).toEqual([p.id, winner.id]);
    expect(lost.data['why']).toBe(`${winner['name'] as string} was named the master first`);
    expect(row['failed']).toBe('lost');
    expect(holds(w, p, A.lost, winner.id)).toBe(true);
    expect(holds(w, p, A.rival, winner.id) && holds(w, winner, A.rival, p.id)).toBe(true);
  });

  it('takes one of the turn at once when someone is wed, saying so', () => {
    const w = createWorld(sim, 'anvil');
    const [p, q] = alive(w) as [EntityRow, EntityRow];
    toSelfHour(w);
    Object.assign(p, { partner: q.id });
    Object.assign(q, { partner: p.id });
    toSelfHour(w);
    const took = lines(w, 'self.ambition').find((e) => e.actors[0] === p.id)!;
    expect(took.data['turn']).toBe(content.self.turns.married);
    const row = (w.entities['ambition'] ?? []).find((a) => a['person'] === p.id)!;
    expect(content.self.ambitions.find((d) => d.id === row['ambition'])!.when).toBe('married');
  });

  it('names one who died still wanting it at the burial', () => {
    const w = createWorld(sim, 'anvil');
    const p = alive(w)[0]!;
    const row = wants(w, p, 'house', { best: 5 });
    toSelfHour(w);
    p['status'] = 'dead';
    const buried = line(w, 'health.buried', {
      actors: [p.id],
      data: { name: p['name'] as string, by: 'the others', mourners: 'All', them: 'them' },
    });
    step(w, sim, TICKS_PER_HOUR);
    const at = lines(w, 'self.diedWanting').find((e) => e.actors[0] === p.id)!;
    expect(at.causes).toEqual([buried, p['arrived']]);
    expect(at.data['text']).toMatch(/^to have a house of (his|her) own$/);
    expect(row['failed']).toBe('died');
  });
});

describe('the elder seat', () => {
  it('counts one vote once, though the chosen line and the runner-up memory both name it', () => {
    const w = createWorld(sim, 'anvil');
    const [p, q] = alive(w) as [EntityRow, EntityRow];
    const row = wants(w, p, 'elder');
    const ctx = contextFor(w, sim, selfSystem);
    const moot = line(w, 'colony.elder', { actors: [q.id], data: { name: 'x', why: 'y' } });
    addMemory(ctx, p.id, content.colony.elder.vote.passed, moot, q.id);
    const chosen = line(w, 'colony.elder', { actors: [q.id], data: { name: 'x', why: 'y' } });
    settleLines(ctx, [findEvent(w.log, chosen)!]);
    toSelfHour(w);
    expect([row['losses'], row['about'], lines(w, 'self.lost')]).toEqual([1, q.id, []]);
  });
});
