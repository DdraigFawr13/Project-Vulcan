// Divergence pass (V-318 q3): the lord's demands and hard years end ambitions in life that have
// stood still, citing the blow; one still moving is spared; a rival who gets there first wins it.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  emit,
  findEvent,
  templatesOf,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { addMemory } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { settleBlows } from './blows.ts';
import { selfSystem } from './system.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const S = content.self;
const alive = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const line = (w: World, type: string, fields: Parameters<typeof emit>[3]) =>
  emit(w, templatesOf(content.events), type, fields);

/** Gives `p` the open ambition `id`, last a step closer `still` days ago. */
function wants(w: World, p: EntityRow, id: string, still: number, skill = '') {
  addEntity(w, 'ambition', {
    ...{ person: p.id, ambition: id, skill, about: 0, line: p['arrived'] as number },
    ...{ since: w.tick, done: 0, ended: 0, failed: '', best: 0, losses: 0, end: 0 },
    moved: w.tick - still * TICKS_PER_DAY,
  });
  return (w.entities['ambition'] ?? []).at(-1)!;
}

describe('blows and rivals', () => {
  it("the lord's tithe ends a larder long wanted with no step closer, sparing one still moving", () => {
    const w = createWorld(sim, 'anvil');
    w.tick += 400 * TICKS_PER_DAY;
    const [p, q] = alive(w) as [EntityRow, EntityRow];
    const lord = S.blows.find((b) => b.id === 'lord')!;
    const stale = wants(w, p, 'larder', lord.stale);
    const moving = wants(w, q, 'larder', lord.stale - 1);
    const keys = ['brought', 'lean', 'lord', 'name', 'owed', 'reeve', 'share', 'short', 'there'];
    const tithe = line(w, 'lord.tithed', {
      data: Object.fromEntries([...keys, 'took'].map((k) => [k, 'x'])),
    });
    settleBlows(contextFor(w, sim, selfSystem), [findEvent(w.log, tithe)!]);
    const gave = lines(w, 'self.gaveUp');
    expect(gave.map((e) => [e.actors[0], e.data['missing']])).toEqual([[p.id, lord.missing]]);
    expect(gave[0]!.causes).toContain(tithe);
    expect([stale['failed'], moving['failed'], moving['ended']]).toEqual(['gone', '', 0]);
  });

  it('a hard turning point strikes too, but never a patient ambition', () => {
    const w = createWorld(sim, 'anvil');
    w.tick += 400 * TICKS_PER_DAY;
    const [p, q] = alive(w) as [EntityRow, EntityRow];
    const house = wants(w, p, 'house', 300);
    const lord = wants(w, q, 'lord', 300);
    const hard = line(w, 'turning.point', { data: { kind: 'hard', what: 'x' } });
    settleBlows(contextFor(w, sim, selfSystem), [findEvent(w.log, hard)!]);
    expect([house['failed'], lord['failed']]).toEqual(['gone', '']);
  });

  it('a rival who gets there first wins it: both named, only the one holding the grudge', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, selfSystem);
    const [winner, p, q] = alive(w) as [EntityRow, EntityRow, EntityRow];
    const won = wants(w, winner, 'masterwork', 0, 'crafting');
    const mine = wants(w, p, 'masterwork', 0, 'crafting');
    const theirs = wants(w, q, 'masterwork', 0, 'crafting');
    addMemory(ctx, p.id, S.rivals.memories[0]!, w.begunEvent, winner.id);
    const done = line(w, 'self.fulfilled', { actors: [winner.id], data: { name: 'x', text: 'y' } });
    Object.assign(won, { done: 1, ended: w.tick, end: done });
    settleBlows(ctx, [findEvent(w.log, done)!]);
    const [lost] = lines(w, 'self.lost');
    expect([lost!.actors, lost!.causes.includes(done)]).toEqual([[p.id, winner.id], true]);
    expect([mine['failed'], theirs['failed']]).toEqual(['lost', '']);
  });
});
