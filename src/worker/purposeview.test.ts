// 8P Slice 5 (V-418): the founders' card comes first and obeys the Decisions stop; the promise and
// the aim in the Moot's words; what would break the promise is warned of by law and on a card's
// plates, and no more once broken. (What each does is src/engine/purpose's tests.)
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  applyDue,
  createSim,
  createWorld,
  emit,
  promiseCard,
  step,
  submitCommand,
  TICKS_PER_DAY,
} from '../engine/index.ts';
import { cardView } from './cardview.ts';
import { purposeView, warnings } from './purposeview.ts';

const PAUSE = { cards: 'pause' } as Parameters<typeof cardView>[1];

function valley(seed = 'smoke/2') {
  const sim = createSim(content);
  const w = createWorld(sim, seed);
  // Paused, as a player's tap is.
  const order = (kind: string, data: Record<string, string>) => {
    submitCommand(w, { tick: w.tick + 1, kind, data });
    applyDue(w, sim);
  };
  return { sim, w, order };
}

describe('the purpose on the pages', () => {
  it('asks on the first morning, unless Decisions stop nothing, and goes once answered', () => {
    const { w, order } = valley();
    const { card } = cardView(w, PAUSE);
    expect(card!.kind).toBe('promise');
    expect(card!.plates.map((p) => !!p.person)).toEqual([true, true, true, false]);
    expect(card!.plates.at(-1)!.command).toBeUndefined();
    expect(cardView(w, { ...PAUSE, cards: 'note' })).toEqual({});
    const { kind, data } = card!.plates[0]!.command!;
    order(kind, data as Record<string, string>);
    expect(cardView(w, PAUSE).card).toBeUndefined();
    expect(purposeView(w).promise!.name).toBe(card!.plates[0]!.name);
  });

  it('warns of what breaks the promise, by law, until it is broken', () => {
    const { w, order } = valley();
    expect(promiseCard(w, content)!.plates.map((p) => p.id)).toContain('wrongs');
    expect(warnings(w)).toEqual({});
    order('makePromise', { promise: 'wrongs' });
    const { asked, name } = purposeView(w).promise!;
    const warns = warnings(w);
    expect(Object.keys(warns)).toEqual(['punishment:none']);
    expect(warns['punishment:none']).toContain(`${asked.replace(' asked it', '')}: “Every wrong`);
    expect(name).toBe('“Every wrong is answered.”');
    order('setLaw', { law: 'punishment', setting: 'none' });
    expect(purposeView(w).promise).toMatchObject({
      broken: true,
      so: expect.stringMatching(/^Broken: /),
    });
    expect(warnings(w)).toEqual({});
  });

  it("warns on a card's plate that would break it, and on no other", () => {
    const { sim, w, order } = valley('anvil/1');
    order('makePromise', { promise: 'full' });
    step(w, sim, 1);
    emit(w, sim.templates, 'card.winter', { data: { food: 10, mouths: 5, days: 2, harvest: 200 } });
    step(w, sim, 1);
    const warned = cardView(w, PAUSE).card!.plates.filter((p) => p.warn);
    expect(warned.map((p) => p.command!.data)).toEqual([{ law: 'rations', setting: 'short' }]);
    expect(warned[0]!.warn).toContain('Nobody goes hungry here');
  });

  it("offers aims at a season's turn, and one backed takes their place", () => {
    const { sim, w, order } = valley();
    expect(purposeView(w)).toEqual({});
    w.tick = 168 * TICKS_PER_DAY - 1;
    step(w, sim, 1);
    const { offers } = purposeView(w);
    expect(offers!.list.length).toBeGreaterThan(1);
    expect(offers!.body).toContain('autumn');
    const first = offers!.list[0]!;
    order('backAim', { aim: first.id });
    const now = purposeView(w);
    expect(now.offers).toBeUndefined();
    expect(now.aim!.name.toLowerCase()).toBe(first.name.toLowerCase());
    order('dropAim', {});
    expect(purposeView(w).aim).toBeUndefined();
  });
});
