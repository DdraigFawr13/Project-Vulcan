// 6U Slice 3 (V-276): a lean opens only from land the valley has, with a line naming it; its bar
// passed, the next cart or the reeve carries the word and it is known; it fails its own way with
// a line naming the cause, and a year failing it is gone; a lake gives fewer fish as it empties.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  emit,
  step,
  streamFor,
  templatesOf,
  TICKS_PER_DAY,
  type SystemContext,
  type WorldState,
} from '../index.ts';
import { failDaily, springFish } from './fail.ts';
import { lakeIndex, lakesNear, landOf } from './land.ts';
import { lakesOf, leanRow } from './tables.ts';
import { carryWord, fishCaught, fishShare, knownFor, leanAsk, leanTally } from './tally.ts';

const sim = createSim(content);
const ctxOf = (w: WorldState): SystemContext => ({
  world: w,
  content,
  state: w.systems['lean']!,
  rng: () => streamFor(w, 'lean'),
  emit: (type, fields) => emit(w, templatesOf(content.events), type, fields),
  hooks: {},
});
const linesOf = (w: WorldState, type: string) => allLines(w).filter((l) => l.type === type);

// Anvil 1 has a big lake by its green (V-276's table); one day lets the lean system look.
const w = createWorld(sim, 'anvil/1');
step(w, sim, TICKS_PER_DAY);

describe('valley leans', () => {
  it('opens a lean only from land the valley has, naming the land', () => {
    for (const def of content.leans.kinds) {
      const row = leanRow(w, def.id);
      const n = landOf(w, content, def);
      expect(!!row, def.id).toBe(n >= def.opens.least);
      if (row) {
        const line = linesOf(w, 'lean.opened').find((l) => l.id === row['line']);
        expect(String(line?.data['land'])).toContain(String(row['at']));
      }
    }
    expect(leanRow(w, 'fish')?.['state']).toBe('open');
  });

  it('is known once its bar is passed and a cart carries the word, citing the cart', () => {
    const def = content.leans.kinds.find((k) => k.id === 'fish')!;
    leanTally(w, def.known.count, def.known.bar - 1);
    step(w, sim, TICKS_PER_DAY);
    expect(leanRow(w, 'fish')!['due']).toBe(0);
    leanTally(w, def.known.count, 1);
    step(w, sim, TICKS_PER_DAY);
    expect(leanRow(w, 'fish')!['due']).toBeGreaterThan(0);
    const cart = w.begunEvent;
    carryWord(ctxOf(w), cart, 'A cart');
    const known = linesOf(w, 'lean.known').at(-1)!;
    expect(known.causes).toContain(cart);
    expect(known.data['made']).toBe(`${def.known.bar} fish caught this year`);
    expect(leanRow(w, 'fish')!['state']).toBe('known');
    expect(knownFor(w, content)).toBe('fish');
    // The lord asks for it once a year, not twice.
    expect(leanAsk(ctxOf(w))?.good).toBe(def.ask!.good);
    expect(leanAsk(ctxOf(w))).toBeUndefined();
  });

  it('past its keep, forgets the weakest other lean, which must pass its bar anew', () => {
    const v = createWorld(sim, 'anvil/1');
    step(v, sim, TICKS_PER_DAY);
    const one = { ...content, leans: { ...content.leans, keep: 1 } };
    const ctx = { ...ctxOf(v), content: one };
    for (const def of content.leans.kinds.filter((k) => leanRow(v, k.id)))
      leanTally(v, def.known.count, def.known.bar * (def.id === 'fish' ? 1 : 3));
    step(v, sim, TICKS_PER_DAY);
    carryWord(ctx, v.begunEvent, 'A cart');
    expect(leanRow(v, 'fish')!['state']).toBe('open');
    expect(leanRow(v, 'timber')!['state']).toBe('known');
    expect(linesOf(v, 'lean.forgotten')).toHaveLength(1);
    step(v, sim, TICKS_PER_DAY);
    expect(leanRow(v, 'fish')!['due']).toBe(0);
  });

  it('gives fewer fish as a lake empties', () => {
    const [k] = [...lakesNear(w, 40)];
    const lake = lakesOf(w)[k!]!;
    const tile = lakeIndex(w).indexOf(k!);
    expect(fishShare(w, tile)).toBe(100);
    fishCaught(w, tile, Math.floor((lake['full'] as number) / 2));
    expect(fishShare(w, tile)).toBeLessThanOrEqual(50);
  });

  it('fails when the lakes are fished out two springs running, then is gone a year later', () => {
    const ctx = ctxOf(w);
    for (let spring = 0; spring < content.leans.lake.years; spring += 1) {
      for (const l of lakesOf(w)) l['fish'] = 0;
      springFish(ctx);
    }
    const row = leanRow(w, 'fish')!;
    expect(row['state']).toBe('failing');
    const fail = linesOf(w, 'lean.failing').at(-1)!;
    expect(String(fail.data['why'])).toContain('fished out two years running');
    expect(fail.causes).toContain(row['known']);
    w.tick += content.leans.goneAfter * TICKS_PER_DAY;
    failDaily(ctx);
    expect(row['state']).toBe('gone');
    expect(linesOf(w, 'lean.gone').at(-1)!.causes).toContain(fail.id);
    expect(knownFor(w, content)).toBe('');
  });
});
