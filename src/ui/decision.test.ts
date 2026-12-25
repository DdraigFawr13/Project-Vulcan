// The decision card's choice while it is held (8P review): kept as its card changes, but let go once
// its lever was moved by hand, so the later order stands.
import { describe, expect, it } from 'vitest';
import type { CardView } from '../worker/index.ts';
import { keptChoice } from './decision.ts';

const card = (at: string, id = 'short') =>
  ({
    plates: [{ id, name: 'Short rations', cost: '', at }, { id: 'none' }],
  }) as unknown as CardView;

describe('a choice held until time runs', () => {
  it('keeps up with its card until its lever is moved, or its plate goes', () => {
    const chosen = card('full').plates[0]!;
    expect(keptChoice(card('full'), chosen)).toMatchObject({ id: 'short' });
    expect(keptChoice(card('hunger'), chosen)).toBeUndefined();
    expect(keptChoice(card('full', 'other'), chosen)).toBeUndefined();
    expect(keptChoice(undefined, chosen)).toBeUndefined();
    // Say nothing has no lever to move.
    expect(keptChoice(card('hunger'), card('full').plates[1])).toMatchObject({ id: 'none' });
  });
});
