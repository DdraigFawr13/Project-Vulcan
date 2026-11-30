// The test runs' remembered worlds (tools/world-memo.ts): a copy is the world a fresh call makes,
// runs the same, and is never shared with another caller.
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { content } from '../../src/content/index.ts';
import { createSim, createWorld, step } from '../../src/engine/index.ts';
import type { LineHook } from '../../src/engine/people/index.ts';
import { madeSoFar, remembered } from '../world-memo.ts';

describe('remembered worlds', () => {
  it('hands out copies that run the same as a world made fresh', () => {
    const sim = createSim(content);
    const before = madeSoFar();
    const a = createWorld(sim, 'anvil');
    a.entities['person']![0]!['name'] = 'Changed';
    const b = createWorld(sim, 'anvil');
    // The engine's createWorld goes through `remembered` (tools/world-memo-plugin.ts): made once.
    expect(madeSoFar() - before).toBeLessThanOrEqual(1);
    if (process.env['VULCAN_WORLD_MEMO'] !== 'off') expect(madeSoFar()).toBeGreaterThan(0);
    expect(b === a).toBe(false);
    expect(b.entities['person']![0]!['name']).not.toBe('Changed');
    // A sim with a hook plugged in is always made fresh; this hook gives back the line it is given.
    const own = { ...sim, hooks: { line: (...[, , , today]: Parameters<LineHook>) => today } };
    const fresh = createWorld(own, 'anvil');
    step(b, sim, 60);
    step(fresh, own, 60);
    expect(isDeepStrictEqual(b, fresh)).toBe(true);
  });

  it('keys by content, systems, seed and look, and makes a sim with a hook fresh', () => {
    let calls = 0;
    const make = (_: unknown, seed: string, look: number) => ({ seed, look, made: (calls += 1) });
    const sim = { content: {}, systems: [], recentDays: 7, hooks: {} };
    expect(remembered(make, sim, 's', 0)).toEqual({ seed: 's', look: 0, made: 1 });
    expect(remembered(make, { ...sim }, 's', 0).made).toBe(1);
    expect(remembered(make, sim, 's', 1).made).toBe(2);
    expect(remembered(make, sim, 't', 0).made).toBe(3);
    expect(remembered(make, { ...sim, content: {} }, 's', 0).made).toBe(4);
    expect(remembered(make, { ...sim, recentDays: 8 }, 's', 0).made).toBe(5);
    expect(remembered(make, { ...sim, hooks: { line: () => {} } }, 's', 0).made).toBe(6);
    expect(remembered(make, { ...sim, hooks: { line: () => {} } }, 's', 0).made).toBe(7);
  });
});
