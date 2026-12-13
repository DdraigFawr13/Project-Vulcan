// 6U Slice 8 part 2 (V-290 q6, q7): the great work's Build sheet row and its map mark, read from a
// work the moot chose and sited (the bigwork system run as its own test does).
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  createSim,
  createWorld,
  grown,
  TICKS_PER_DAY,
  type SimEvent,
  type Stub,
} from '../engine/index.ts';
import { addEntity } from '../engine/entity/index.ts';
import { contextFor } from '../engine/sim/system.ts';
import { bigworkSystem } from '../engine/bigwork/system.ts';
import { greatWorkRow, workMarks } from './workview.ts';

const sim = createSim(content);
const line = (e: SimEvent | Stub) => ({ text: `line ${e.id}` }) as never;

describe('the great work on screen', () => {
  it('shows nothing before a work, then the chosen and sited work with its stages', () => {
    const w = createWorld(sim, 'anvil');
    expect(greatWorkRow(w, line)).toBeUndefined();
    expect(workMarks(w)).toEqual([]);
    const ctx = contextFor(w, sim, bigworkSystem);
    const begun = w.begunEvent;
    addEntity(w, 'lean', {
      kind: 'fish',
      state: 'known',
      known: begun,
      line: begun,
      piece: 0,
      what: '',
    });
    addEntity(w, 'cause', { cause: 'fedWinter', by: 8, text: 'fed', line: begun, until: 1e9 });
    const people = (w.entities['person'] ?? []).filter((p) => grown(w, content, p));
    for (const p of people) p['trade'] = 'fishing';
    const there = people.map((p) => p.id);
    addEntity(w, 'moot', { kind: 'moot', state: 'held', there, outside: [], line: begun });
    bigworkSystem.run!(ctx);
    const row = greatWorkRow(w, line)!;
    expect(row.state).toBe('building');
    expect(row.words).toMatch(/of the green: the footing is rising\.$/);
    expect(row.stages.map((s) => s.state)).toEqual(['now', 'later', 'later']);
    expect(row.stages[0]!.all).toBe(content.works.size.w * content.works.size.h);
    expect(row.stages[0]!.laid).toBe(0);
    expect(row.waits).toMatch(/^Waits for /);
    expect(row.chose!.text).toMatch(/^line \d+$/);
    expect(row.here!.line).toBeGreaterThan(row.chose!.line);
    expect(row.back).toBe(true);
    expect(row.at).toBeDefined();
    expect(row.untouched).toBeUndefined();
    // A day on with nothing laid: the Untouched note, marked at the warning and the end.
    w.tick += 2 * TICKS_PER_DAY;
    const u = greatWorkRow(w, line)!.untouched!;
    expect(u.days).toBe(2);
    expect(u.text).toBe(
      `Untouched 2 days: a warning at ${content.works.warn}, given up at ${content.works.abandon} with what stands left a ruin.`,
    );
    const [mark] = workMarks(w);
    expect(mark!.label).toMatch(/ · footing, 1 of 3$/);
    expect(mark!.art).toBeUndefined();
    // Without a line function (tests of the rest of the sheet) the lines are left out.
    expect(greatWorkRow(w)!.chose).toBeUndefined();
  });
});
