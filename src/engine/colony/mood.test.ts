// The colony's mood word (V-391): each sick or hurt person counts as no better than the top of
// Low, and "Sick or hurt" heads the causes, citing the bout.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { alive } from '../entity/index.ts';
import { createSim, createWorld, step, submitCommand, withoutAccidents } from '../index.ts';
import { moodOf } from '../needs/index.ts';
import { colonyMood } from './mood.ts';

const game = withoutAccidents(content);
const sim = createSim(game);

describe('colony mood', () => {
  it('counts the sick as no better than Low and names them first', () => {
    const w = createWorld(sim, 'kiln');
    step(w, sim, 6 * 60);
    expect(colonyMood(w, game).causes.map((c) => c.name)).not.toContain('Sick or hurt');
    const band = alive(w);
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'sicken',
      data: { person: band[0]!.id, ill: 'chill' },
    });
    step(w, sim, 2);
    const m = colonyMood(w, game);
    expect(m.causes[0]).toMatchObject({ name: 'Sick or hurt', people: 1 });
    expect(m.causes[0]!.line).toBeGreaterThan(0);
    const top = game.life.mood.find((x) => x.word === 'Steady')!.at - 1;
    const v = (id: number) => moodOf(w, id)!['value'] as number;
    const sum = band.reduce((n, p, k) => n + (k === 0 ? Math.min(v(p.id), top) : v(p.id)), 0);
    expect(m.value).toBe(Math.floor(sum / band.length));
  });
});
