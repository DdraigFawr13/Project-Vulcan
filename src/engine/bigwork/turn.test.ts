// 6F Slice 7 part 2 done-when (V-304 q2-q4): the turned river is offered at the moot for the
// trouble `river` only while The land stands at Bend it; it is sited by the river's course on the
// far side from the homes; built in three stages (bed, dam, letting in); finished, the river runs
// in the new bed, the old stretch is a pond and the dam dry ground, and water still reaches the
// edge. Smoke (smoke/2) has ground for one at today's dials (RIVERS_THAT_MOVE "Part 2 as built").
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  finishPlan,
  grown,
  TICKS_PER_DAY,
  WATER,
  type EntityRow,
} from '../index.ts';
import { addEntity } from '../entity/index.ts';
import { stillReaches } from '../map/index.ts';
import { addMemory } from '../needs/index.ts';
import { contextFor, type SystemContext } from '../sim/system.ts';
import { seasonNo } from './choose.ts';
import { bigworkSystem } from './system.ts';
import { courseFor, courseOf } from './turn.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const work = (w: World) => (w.entities['bigwork'] ?? [])[0]!;
const plansOf = (w: World, id: number) =>
  (w.entities['plan'] ?? []).filter((p) => p['house'] === id);
const RIVER = WATER.indexOf('river');
const LAKE = WATER.indexOf('lake');

/** Smoke after a fed winter, The land at `setting`, the river's trouble felt a season by the
 * grown-ups, who hold a moot. */
function riverValley(setting: string): { w: World; ctx: SystemContext } {
  const w = createWorld(sim, 'smoke/2');
  const ctx = contextFor(w, sim, bigworkSystem);
  const line = w.begunEvent;
  addEntity(w, 'law', { law: 'land', setting, line, changed: 0 });
  addEntity(w, 'cause', { cause: 'fedWinter', by: 8, text: 'fed', line, until: 1e9 });
  const who = (w.entities['person'] ?? []).filter(
    (p) => p['status'] === 'alive' && grown(w, content, p),
  );
  for (const p of who) addMemory(ctx, p.id, 'river-took', line);
  ctx.state[`felt:river:${seasonNo(w, content)}`] = content.works.felt;
  const there = who.map((p: EntityRow) => p.id);
  addEntity(w, 'moot', { kind: 'moot', state: 'held', there, outside: [], line });
  return { w, ctx };
}

function days(w: World, ctx: SystemContext, n: number): void {
  for (let d = 0; d < n; d++) {
    w.tick += TICKS_PER_DAY;
    bigworkSystem.run!(ctx);
  }
}

describe('the turned river', () => {
  it('is offered for the river only while The land stands at Bend it', () => {
    const { w, ctx } = riverValley('gentle');
    bigworkSystem.run!(ctx);
    expect((w.entities['bigwork'] ?? []).map((r) => r['kind'])).not.toContain('river');
  });

  it('sited by the course, built in three stages, it turns the river away from the homes', () => {
    const { w, ctx } = riverValley('bend');
    bigworkSystem.run!(ctx);
    expect(work(w)['kind']).toBe('river');
    bigworkSystem.run!(ctx);
    const [sited] = lines(w, 'bigwork.sited');
    expect(sited).toBeDefined();
    const c = courseOf(work(w));
    expect(c.bed.length).toBeGreaterThan(0);
    expect(c.bed.length).toBeLessThanOrEqual(content.works.river.longest);
    // The bed is planned tile by tile on its course.
    const width = w.map.width;
    const planned = new Set(
      plansOf(w, work(w).id).map((p) => (p['y'] as number) * width + (p['x'] as number)),
    );
    expect(c.bed.every((i) => planned.has(i))).toBe(true);
    const stages = content.works.kinds.find((k) => k.id === 'river')!.stages!;
    for (const stage of stages) {
      for (const p of plansOf(w, work(w).id)) finishPlan(ctx, p, w.begunEvent);
      days(w, ctx, 1);
      expect(lines(w, 'bigwork.stage').at(-1)!.data['stage']).toBe(stage.name);
    }
    const [finished] = lines(w, 'bigwork.finished');
    expect(finished).toBeDefined();
    expect(work(w)['state']).toBe('done');
    const map = w.map;
    expect(c.bed.every((i) => map.water[i] === RIVER)).toBe(true);
    expect(c.pond.every((i) => map.water[i] === LAKE)).toBe(true);
    expect(c.dam.every((i) => map.water[i] === 0)).toBe(true);
    expect(c.bed.every((i) => map.tileCauses[i] === finished!.id)).toBe(true);
    expect(stillReaches(map, map.water, 0)).toBe(true);
    expect(ctx.state['turned']).toBe(finished!.id);
    // Turned once, there is no second course by the homes to dig.
    expect(courseFor(w, content)).toBeUndefined();
  });

  it('sent back, it is refused: the river can be turned only one way', () => {
    const { w, ctx } = riverValley('bend');
    bigworkSystem.run!(ctx);
    bigworkSystem.run!(ctx);
    bigworkSystem.commands!['sendBackWork']!(
      ctx,
      { tick: w.tick, asked: w.tick, seq: 0, kind: 'sendBackWork', data: { work: work(w).id } },
      w.begunEvent,
    );
    expect(lines(w, 'command.refused').at(-1)!.data['reason']).toBe(
      'the river can be turned only one way',
    );
  });

  it('if the river has left its course by the last stage, it is a ruin, not finished', () => {
    const { w, ctx } = riverValley('bend');
    bigworkSystem.run!(ctx);
    bigworkSystem.run!(ctx);
    const c = courseOf(work(w));
    const stages = content.works.kinds.find((k) => k.id === 'river')!.stages!;
    for (const [n] of stages.entries()) {
      // A great flood (stood in for here) leaves part of the stretch dry before the letting in.
      if (n === stages.length - 1) w.map.water[c.pond[0]!] = 0;
      for (const p of plansOf(w, work(w).id)) finishPlan(ctx, p, w.begunEvent);
      days(w, ctx, 1);
    }
    expect(lines(w, 'bigwork.finished')).toEqual([]);
    const [gone] = lines(w, 'bigwork.riverGone');
    expect(gone!.data['laid']).toBe(gone!.data['all']);
    expect(work(w)['state']).toBe('ruin');
    expect(ctx.state['turned']).toBeUndefined();
  });
});
