// P7 Slice 6 part 3 (V-343 q3 and defaults): wards. A household asks for a ward against
// sickness after one of them falls sick, of the valley's earth or mind Gifted, who carves it over
// the door at the work of the gift, paid from the store; no outsider's spell crosses that door;
// the ward ends when the house falls.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  withoutAccidents,
} from '../index.ts';
import { itemsAt, layItem, storeOf } from '../goods/index.ts';
import { illsOf } from '../health/index.ts';
import { giftSystem } from '../gift/index.ts';
import { warded } from '../gift/heal.ts';
import { contextFor } from '../sim/system.ts';
import { cunningSystem } from './system.ts';

const content = withoutAccidents(game);
const sim = createSim(content);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

/** Ledger a day in: founder 0 a taught earth Gifted, founder 1's household in a built cottage,
 * a cloak in the store. */
function valley() {
  const w = createWorld(sim, 'ledger');
  step(w, sim, DAY);
  giftSystem.run!(contextFor(w, sim, giftSystem));
  const [p, q] = (w.entities['person'] ?? []).filter((x) => x['status'] === 'alive');
  const g = (w.entities['gift'] ?? []).find((r) => r['person'] === p!.id)!;
  Object.assign(g, { tier: 'gifted', school: 'earth', power: 5, taught: w.begunEvent });
  const h = (w.entities['house'] ?? [])[0]!;
  Object.assign(h, { state: 'built', owner: q!.id, built: w.begunEvent });
  const tile = storeOf(w).find((s) => !itemsAt(w, s['x'] as number, s['y'] as number, 0).length)!;
  layItem(w, {
    ...{ kind: 'cloak', count: 1, x: tile['x'] as number, y: tile['y'] as number, z: 0 },
    made: w.begunEvent,
  });
  return { w, p: p!, q: q!, h };
}

/** Steps to the asking hour and runs the cunning system once. */
function toAskHour(w: World) {
  while (Math.floor((w.tick % DAY) / 60) !== content.cunning.ward.hour) step(w, sim, 60);
  cunningSystem.run!(contextFor(w, sim, cunningSystem));
}

describe('wards', () => {
  it('is asked for after a sickness and carved over the door, paid from the store', () => {
    const { w, p, q, h } = valley();
    submitCommand(w, { tick: w.tick + 1, kind: 'sicken', data: { person: q.id, ill: 'chill' } });
    for (let t = 0; t < DAY && !illsOf(w).some((r) => r['line']); t += 60) step(w, sim, 60);
    toAskHour(w);
    const asked = lines(w, 'ward.asked')[0]!;
    expect(asked.actors).toEqual([q.id, p.id]);
    expect(asked.causes).toEqual([illsOf(w).find((r) => r['person'] === q.id)!['line']]);
    const row = (w.entities['ward'] ?? [])[0]!;
    expect(row).toMatchObject({ house: h.id, against: 'sickness', state: 'asked' });
    submitCommand(w, {
      tick: w.tick + 1,
      kind: 'setPriority',
      data: { person: p.id, job: 'gift', level: 1 },
    });
    for (let t = 0; t < 2 * DAY && !lines(w, 'ward.carved').length; t += 30) step(w, sim, 30);
    const carved = lines(w, 'ward.carved')[0]!;
    expect(carved.causes).toEqual([asked.id]);
    expect(row).toMatchObject({ state: 'carved', line: carved.id, paid: 'wool cloak' });
  });

  it("keeps an outsider's spell off those under the roof, and ends when the house falls", () => {
    const { w, p, q, h } = valley();
    w.entities['ward'] = [
      {
        ...{ id: w.nextEntityId++, house: h.id, against: 'beasts', asker: q.id, carver: p.id },
        ...{ cause: 0, asked: 0, state: 'carved', line: w.begunEvent, season: 0, paid: '' },
        ended: 0,
      },
    ];
    const ctx = contextFor(w, sim, cunningSystem);
    Object.assign(q, { x: (h['x'] as number) + 1, y: (h['y'] as number) + 1, z: 0 });
    expect(warded(ctx, p, q)).toBe(true);
    Object.assign(q, { x: (h['x'] as number) - 3 });
    expect(warded(ctx, p, q)).toBe(false);
    h['state'] = 'plan';
    toAskHour(w);
    expect((w.entities['ward'] ?? [])[0]!['ended']).toBeGreaterThan(0);
  });
});
