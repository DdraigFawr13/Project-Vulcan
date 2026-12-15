// P7 Slice 2 part 2 (V-330): a taught Gifted's sheet says their school and the spells they know,
// why? to the line of the last one learnt; nothing for anyone untaught or ungifted.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { addEntity, createSim, createWorld, type EntityRow } from '../engine/index.ts';
import { giftView } from './giftview.ts';

describe('the taught line on the person sheet', () => {
  it('names the school and spells of the taught, and nothing for the untaught', () => {
    const w = createWorld(createSim(content), 'anvil');
    const [p, q, r] = (w.entities['person'] ?? []) as [EntityRow, EntityRow, EntityRow];
    const line = w.begunEvent;
    const gift = (who: EntityRow, more: Record<string, number | string>) =>
      addEntity(w, 'gift', {
        ...{ person: who.id, tier: 'gifted', school: 'earth', power: 4, why: '', line },
        ...{ taught: 0, spells: '', last: 0 },
        ...more,
      });
    gift(p, { taught: line, spells: 'mend|shape_stone', last: line });
    gift(q, {});
    expect(giftView(w, p)).toEqual({
      taught: { text: 'Taught earth magic: mend, shape stone.', why: line },
    });
    expect(giftView(w, q)).toEqual({});
    expect(giftView(w, r)).toEqual({});
  });
});
