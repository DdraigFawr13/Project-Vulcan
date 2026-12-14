// 6F Slice 9 (V-312): in a drought one trip from the water waters fewer rows (q1), and after a
// flood the next field is drawn down onto the silt it left (q2).
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  createSim,
  createWorld,
  emit,
  streamFor,
  templatesOf,
  type SystemContext,
  type WorldState,
} from '../index.ts';
import { pailOf } from '../land/water-fields.ts';
import { chooseField } from './fieldsite.ts';
import { greenOf } from './ring.ts';

const sim = createSim(content);
const ctxOf = (w: WorldState): SystemContext => ({
  world: w,
  content,
  state: w.systems['build']!,
  rng: () => streamFor(w, 'build'),
  emit: (type, fields) => emit(w, templatesOf(content.events), type, fields),
  hooks: {},
});

describe('drought water', () => {
  it('a pail waters fewer rows in a drought than in a dry spell', () => {
    const w = createWorld(sim, 'anvil');
    const ctx = ctxOf(w);
    const weather = w.systems['weather']!;
    weather['drought'] = 0;
    const dry = pailOf(ctx);
    expect(dry).toBe(content.buildings.field.dry.tiles);
    weather['drought'] = 1;
    expect(pailOf(ctx)).toBe(Math.max(1, Math.round(dry * content.seasons.storms.drought.carry)));
    expect(pailOf(ctx)).toBeLessThan(dry);
  });
});

describe('fields after a flood', () => {
  it('the next field goes onto silted ground over the nearest bare block', () => {
    const w = createWorld(sim, 'anvil');
    const green = greenOf(w);
    const want = content.buildings.field.least;
    const first = chooseField(w, content, green, want, new Set())!;
    expect(first.silt).toBe(0);
    // The next best block, with the first left out, is where the flood lays its silt.
    const other = chooseField(w, content, green, want, new Set(first.tiles))!;
    expect(other.tiles.some((i) => first.tiles.includes(i))).toBe(false);
    for (const i of other.tiles) w.map.silt[i] = 3;
    const after = chooseField(w, content, green, want, new Set())!;
    expect(after.tiles).toEqual(other.tiles);
    expect(after.silt).toBe(other.tiles.length);
  });
});
