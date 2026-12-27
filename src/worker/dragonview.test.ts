// P8 Slice 9 (V-439 q1): what the page shows of the dragon near a valley: its row and lair on the
// Region page and the picker, itself on the map while it is here, and its page. The visit itself is
// engine/dragon's test.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import {
  createSim,
  createWorld,
  dragonOf,
  step,
  submitCommand,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { cardView } from './cardview.ts';
import { dragonMark, dragonPage, dragonView, regionDragon } from './dragonview.ts';
import type { LedgerLine } from './protocol.ts';
import { animalPage } from './wild.ts';

const line = (e: SimEvent | Stub) => ({ id: e.id }) as unknown as LedgerLine;
const sim = createSim(content);
const visited = (seed: string): WorldState => {
  const w = createWorld(sim, seed);
  submitCommand(w, { tick: w.tick + 1, kind: 'showDragon', data: {} });
  step(w, sim, 3);
  return w;
};

describe('the dragon on screen', () => {
  it('names the one in range from day one, on the map or by an arrow to it', () => {
    const w = createWorld(sim, 'amber-hope/1');
    step(w, sim, 1);
    const row = regionDragon(w).dragon!;
    expect(row).toMatchObject({
      name: 'Eurwen the Greedy',
      far: 'A dragon, 4 days north-west',
      text: 'Awake. Takes a third of what a place has. Pendyn paid it in Years 48 and 49.',
      why: dragonOf(w)!['near'],
      mark: { lair: "Eurwen's Barrow", onMap: true, words: 'A dragon, 4 days north-west, awake' },
    });
    expect(dragonMark('clay-nant/1')).toMatchObject({ onMap: false });
    expect(dragonMark('cinder-ridge/2')!.words).toMatch(/, asleep until Year 6$/);
  });

  it('says nothing where none is in range', () => {
    const w = createWorld(sim, 'anvil/1');
    step(w, sim, 1);
    expect(dragonMark('anvil/1')).toBeUndefined();
    expect(regionDragon(w)).toEqual({});
    expect(dragonView(w)).toEqual([]);
  });

  it('shows it while it is here, with its price on its page, and its card is about it', () => {
    const w = visited('anvil/1');
    const d = dragonOf(w)!;
    expect(dragonView(w)).toEqual([
      expect.objectContaining({ id: d.id, kind: 'dragon', moving: false, x: d['gx'] }),
    ]);
    const page = animalPage(w, d.id, line)!;
    const text = (name: string) => page.rows.find(([k]) => k === name)?.[1];
    expect(page.title).toBe('Eurwen the Greedy');
    expect(text('Doing now')).toMatch(/^Down by the green, waiting until about \d\d:00$/);
    expect(text('Its price')).toMatch(/^\d+ of our \d+ food/);
    expect(cardView(w, { cards: 'pause' }).card).toMatchObject({ kind: 'dragon', about: d.id });
    expect(regionDragon(w).dragon!.text).toBe(
      'It is here now. Takes a third of what a place has. It has come down here once.',
    );
    // Going home it turns back the way it came, then it is gone.
    step(w, sim, content.dragon.stay + 1);
    const [off] = dragonView(w);
    expect(off).toMatchObject({ moving: true, facing: (d['hx'] as number) < off!.x ? 'w' : 'e' });
    step(w, sim, 60);
    expect(dragonView(w)).toEqual([]);
    expect(dragonPage(w, d.id, line)).toBeUndefined();
  });
});
