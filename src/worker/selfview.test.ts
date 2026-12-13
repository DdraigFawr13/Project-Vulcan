// P6.4 (V-156): the Memories tab's "Who they are" reads each role in words with what made it,
// and the ambitions as wanted or met (6U Slice 8); P6.7: how far a grievance has carried them past refusing.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { addEntity, createSim, createWorld } from '../engine/index.ts';
import { selfView } from './selfview.ts';

describe('who they are on the Memories tab', () => {
  it('shows roles with their why and the ambition, wanted then done', () => {
    const w = createWorld(createSim(content), 'anvil');
    const p = (w.entities['person'] ?? []).find((q) => q['status'] === 'alive')!;
    w.entities['role'] = [];
    w.entities['ambition'] = [];
    const line = w.begunEvent;
    addEntity(w, 'role', {
      person: p.id,
      role: 'provider',
      points: 4,
      why: 'steady and hardy',
      line,
      since: 0,
    });
    const amb = { person: p.id, ambition: 'trade', skill: 'crafting', line, since: w.tick };
    const open = { done: 0, ended: 0, failed: '', best: 1, moved: w.tick, turn: 'grown', end: 0 };
    const id = addEntity(w, 'ambition', { ...amb, ...open });
    const self = selfView(w, p).self;
    expect(self.roles).toEqual([
      { text: 'Sees themselves as the provider.', note: 'Steady and hardy.', why: line },
    ]);
    // 6U Slice 8: the Ambitions block's row, with its turn of life and how close it is.
    expect(self.ambitions).toEqual([
      {
        band: 'Now',
        text: 'Wants to learn crafting.',
        note: 'Taken on arrival, Thawmonth, Year 1. Crafting at 1 of 4. 672 days more with no step closer and they give it up.',
        why: line,
      },
    ]);
    Object.assign(
      w.entities['ambition']!.find((a) => a.id === id)!,
      { done: 1, ended: w.tick },
    );
    expect(selfView(w, p).self.ambitions[0]).toMatchObject({
      band: 'Met',
      text: 'Set out to learn crafting, and did.',
    });
  });

  it('shows an act step of defiance with its line, and nothing on a law answer', () => {
    const w = createWorld(createSim(content), 'anvil');
    const p = (w.entities['person'] ?? []).find((q) => q['status'] === 'alive')!;
    const line = w.begunEvent;
    w.entities['answer'] = [];
    addEntity(w, 'answer', { person: p.id, law: 'rations', answer: 'refuses', will: 0, line });
    const row = { person: p.id, law: 'rations', step: 3, since: 0, under: 0, misery: 0 };
    addEntity(w, 'defy', { ...row, line, mem: 0, why: 0, belief: '', took: -1, brawled: -1 });
    // Refusing is the Laws sheet's answer: no defiance row here.
    expect(selfView(w, p).self.defiance).toBeUndefined();
    w.entities['defy']![0]!['step'] = 4;
    const d = selfView(w, p).self.defiance!;
    expect(d.text).toMatch(/^Takes from the store, against .+ \(step 4 of 6\)\.$/);
    expect(d.why).toBe(line);
  });
});
