import { describe, expect, it } from 'vitest';
import type { SimEvent, Stub, WorldState } from '../engine/index.ts';
import { ANSWERS } from './answers.ts';
import type { LedgerLine } from './protocol.ts';

// A tap on "why?" always answers: with the causes, else with the line itself (8U Slice 5).

const world = {
  log: [
    { id: 9, causes: [4] },
    { id: 10, causes: [] },
  ],
  stubs: [{ id: 4 }],
} as unknown as WorldState;
const line = (e: SimEvent | Stub) => ({ id: e.id }) as LedgerLine;
const why = (id: number) => {
  const m = ANSWERS.why(world, { type: 'why', id }, line);
  return m.type === 'causes' ? m.lines.map((l) => [l.id, l.depth]) : [];
};

describe('the answer to a "why?"', () => {
  it('gives the causes, not the line asked about', () => expect(why(9)).toEqual([[4, 1]]));

  it('gives the line itself when it is archived without its causes, or has none', () => {
    expect(why(4)).toEqual([[4, 1]]);
    expect(why(10)).toEqual([[10, 1]]);
  });

  it('has nothing to say of a line the world does not hold', () => expect(why(3)).toEqual([]));
});
