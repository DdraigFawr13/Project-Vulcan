// The town on screen (6D Slice 4, V-244): the stage word and its page date each stage reached and
// say what the next waits on; the Build sheet's Hall row stays hidden until the town is a village;
// a lane's plans are ranked by the Lanes row, a road's by the Roads row. Words from the engine.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  addEntity,
  buildSystem,
  createSim,
  createWorld,
  greenOf,
  housesOf,
  planRank,
  step,
  townSystem,
  type EntityRow,
  type SimEvent,
  type Stub,
} from '../engine/index.ts';
import { placeHouse } from '../engine/build/houses.ts';
import { chooseHouse } from '../engine/build/site.ts';
import { contextFor } from '../engine/sim/system.ts';
import { hallRow } from './townrows.ts';
import { townView } from './townview.ts';

const line = (e: SimEvent | Stub) => ({ id: e.id, text: e.type }) as never;

describe('the town on screen', () => {
  it('dates the stages reached, says what the next waits on, and hides the Hall row till Village', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'smoke');
    step(w, sim, 60);
    const camp = townView(w, line);
    expect([camp.word, camp.stages[0]!.state, camp.stages[1]!.state]).toEqual([
      'Camp',
      'now',
      'next',
    ]);
    const ctx = contextFor(w, sim, buildSystem);
    const living = (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
    for (const p of [undefined, ...living]) {
      const pick = chooseHouse(w, content, greenOf(w), 1)!;
      const id = placeHouse(ctx, pick.site, pick.size, pick.wall, 1, {
        ...{ why: 'test', owner: p?.id ?? 0 },
      });
      const h = housesOf(w).find((r) => r.id === id)!;
      Object.assign(h, { state: 'built', built: w.begunEvent, moved: w.begunEvent });
    }
    townSystem.run!(contextFor(w, sim, townSystem));
    const view = townView(w, line);
    expect(view.word).toBe('Hamlet');
    expect(view.line?.id).toBe(w.systems['town']!['r1']);
    expect(view.stages.map((s) => s.state)).toEqual(['done', 'now', 'next', 'later']);
    expect(view.stages[1]!.when).toMatch(/^from Day \d+ of \w+, Year 1$/);
    expect(view.stages[2]!.when).toMatch(/^waits on \d+ things?$/);
    expect(view.stages[2]!.note).toMatch(/more people/);
    expect(hallRow(w)).toBeUndefined();
    w.systems['town']!['stage'] = 2;
    expect(hallRow(w)?.need).toMatch(/holds \d+/);
  });

  it('ranks a lane by the Lanes row and a road by the Roads row', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'smoke');
    const part = content.buildings.roads.part;
    addEntity(w, 'road', { from: 'a', to: 'b', tiles: [1], walks: 0, state: 'plan', line: 7 });
    w.entities['road']!.at(-1)!['kind'] = 'lane';
    addEntity(w, 'want', { kind: 'lane', level: 1, line: 0 });
    const rank = planRank(w, content);
    const plan = (line: number) => ({ id: 0, part, line }) as EntityRow;
    expect(rank(plan(7))).toBe(1);
    expect(rank(plan(8))).toBe(content.buildings.roads.start);
  });
});
