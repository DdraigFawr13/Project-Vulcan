// 6U Slice 6 done-when (V-285 q1 to q3): a trouble felt at V-159's bar `days` days running starts
// a faction at the law's custom that asks the step its members' memories favour, citing the
// trouble line, which names the share and cites their memories; a trouble with no step left, or
// no law (grief), only stands in the ledger; a petition heard is marked for turning points.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  factionsOf,
  grown,
  settingOf,
  step,
  submitCommand,
  TICKS_PER_DAY,
  type EntityRow,
} from '../index.ts';
import { addMemory } from '../needs/index.ts';
import { contextFor, type SystemContext } from '../sim/system.ts';
import { lawsMoved } from './faction.ts';
import { colonySystem } from './system.ts';
import { troublesDay } from './trouble.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const T = content.colony.troubles;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const grownUps = (w: World) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive' && grown(w, content, p));

/** `days` days of every grown-up feeling memory `id` afresh, the colony reckoning each. */
function feel(w: World, ctx: SystemContext, id: string, days: number): EntityRow[] {
  const who = grownUps(w);
  for (let d = 0; d < days; d++) {
    w.tick += TICKS_PER_DAY;
    for (const p of who) addMemory(ctx, p.id, id, w.begunEvent);
    troublesDay(ctx);
  }
  return who;
}

function setLaw(w: World, law: string, setting: string): void {
  submitCommand(w, { tick: w.tick + 1, kind: 'setLaw', data: { law, setting } });
  step(w, sim, 2);
}

describe('troubles', () => {
  it('a cold felt two weeks starts a faction at custom asking for roaring hearths', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, colonySystem);
    expect(settingOf(w, content, 'hearths').id).toBe('steady');
    feel(w, ctx, 'cold-night', T.days - 1);
    expect(lines(w, 'colony.trouble')).toEqual([]);
    const who = feel(w, ctx, 'cold-night', 1);
    const [said] = lines(w, 'colony.trouble');
    expect(said!.data['share']).toBe(`${who.length} of ${who.length}`);
    expect(said!.causes.length).toBeGreaterThan(0);
    const f = factionsOf(w)[0]!;
    expect([f['law'], f['setting'], f['asks'], f['trouble']]).toEqual([
      'hearths',
      'steady',
      'roaring',
      'cold',
    ]);
    expect(lines(w, 'colony.faction')[0]!.causes).toEqual([said!.id]);
    // One line a spell: a fifteenth day says nothing more.
    feel(w, ctx, 'cold-night', 1);
    expect(lines(w, 'colony.trouble')).toHaveLength(1);
    // Answered: the law goes to roaring, the petition is heard and marked for turning points.
    setLaw(w, 'hearths', 'roaring');
    lawsMoved(ctx);
    expect(factionsOf(w)).toEqual([]);
    expect(ctx.state['heard:cold']).toBe(w.tick);
  });

  it('with no step left, or no law, a trouble only stands', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, colonySystem);
    setLaw(w, 'hearths', 'roaring');
    feel(w, ctx, 'cold-night', T.days);
    feel(w, ctx, 'grief', T.days);
    const said = lines(w, 'colony.trouble');
    expect(said.map((e) => [e.data['kind'], e.data['answer']])).toEqual([
      ['cold', T.none],
      ['grief', T.none],
    ]);
    expect(factionsOf(w)).toEqual([]);
  });

  it('hunger asks few feasts, and with feasts already few, Strangers one step shut', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = contextFor(w, sim, colonySystem);
    setLaw(w, 'feasts', 'few');
    feel(w, ctx, 'went-hungry', T.days);
    const f = factionsOf(w)[0]!;
    expect([f['law'], f['asks'], f['trouble']]).toEqual(['strangers', 'closed', 'hunger']);
  });

  it("the valley's own trouble is heard by two in a week; elsewhere it waits for V-159's bar", () => {
    const heard = (lean: string) => {
      const w = createWorld(sim, 'anvil');
      const ctx = contextFor(w, sim, colonySystem);
      addEntity(w, 'lean', { kind: lean, state: 'open' });
      const two = grownUps(w).slice(0, T.land.least);
      for (let d = 0; d < T.land.days; d++) {
        w.tick += TICKS_PER_DAY;
        for (const p of two) addMemory(ctx, p.id, 'bad-air', w.begunEvent);
        troublesDay(ctx);
      }
      return lines(w, 'colony.trouble').map((e) => e.data['kind']);
    };
    expect(heard('ore')).toEqual(['below']);
    expect(heard('fish')).toEqual([]);
  });
});
