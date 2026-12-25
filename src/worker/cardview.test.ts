// Which decision card the page is asked (8P review): with two open the older first, saying another
// waits, then the other; and each plate says where its lever stands.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  applyDue,
  createSim,
  createWorld,
  emit,
  settingOf,
  step,
  submitCommand,
} from '../engine/index.ts';
import { cardView } from './cardview.ts';

const PAUSE = { cards: 'pause' } as Parameters<typeof cardView>[1];

describe('the card the page is asked', () => {
  it('is the older of two open, then the other, each lever told where it stands', () => {
    const sim = createSim(content);
    const w = createWorld(sim, 'anvil/1');
    step(w, sim, 1);
    const [p] = w.entities['person']!;
    const winter = { food: 10, mouths: 5, days: 2, harvest: 200 };
    emit(w, sim.templates, 'card.winter', { data: winter });
    step(w, sim, 1);
    const name = p!['name'] as string;
    const beast = { species: 'wolf', name, why: 'x', fight: '', bitten: '' };
    emit(w, sim.templates, 'wild.attacked', { actors: [p!.id], data: beast });
    step(w, sim, 1);
    const first = cardView(w, PAUSE).card!;
    expect([first.kind, first.more]).toEqual(['winter', true]);
    const law = first.plates.find((x) => x.command?.data['law'] === 'rations')!;
    expect(law.at).toBe(settingOf(w, content, 'rations').id);
    const data = { card: first.id, plate: 'none' };
    submitCommand(w, { tick: w.tick + 1, kind: 'chooseCard', data });
    applyDue(w, sim);
    const second = cardView(w, PAUSE).card!;
    expect([second.kind, second.more]).toEqual(['attack', undefined]);
  });
});
