// P7 Slice 6 part 3: a warded door's house page names its carver, what it wards against, who
// asked and what they paid (done-when P7.7); Slice 9 (V-364 q5) adds what it does as built.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { createSim, createWorld } from '../engine/index.ts';
import { addEntity } from '../engine/entity/index.ts';
import { wardRows } from './wardview.ts';

describe('the warded door', () => {
  it('names its carver, what it wards against, the asker and the pay', () => {
    const world = createWorld(createSim(content), 'ledger/1');
    const [p, q] = world.entities['person']!;
    const h = world.entities['house']?.[0] ?? { id: 1 };
    addEntity(world, 'ward', {
      ...{ house: h.id, against: 'sickness', asker: q!.id, carver: p!.id, cause: 0, asked: 0 },
      ...{ state: 'carved', line: world.begunEvent, season: 0, paid: 'wool cloak', ended: 0 },
    });
    const [row, does] = wardRows(world, h as never);
    expect(row!.name).toBe('Ward');
    expect(row!.text).toBe(
      `Against sickness, carved over the door by ${p!['name'] as string}, Day 1 of Thawmonth, year 1; asked by ${q!['name'] as string}; paid a wool cloak.`,
    );
    expect(row!.why).toBe(world.begunEvent);
    expect(does!.text).toMatch(/^a catching sickness takes those here half as often; no healing/);
    expect(does!.text).toContain('Fair Folk');
  });
});
