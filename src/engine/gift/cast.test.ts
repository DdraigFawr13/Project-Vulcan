// P7 Slice 3 done-whens (PHASE_7.md, V-332): a warmed room shows in temperature and the caster's
// rest; a cast never passes the spell's or the tier's uses a day unless overcast; no child
// overcasts. Also: an overcast is once a trouble, at half strength, three times the rest.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  furnitureOf,
  heatAt,
  roomAt,
  step,
  withoutAccidents,
} from '../index.ts';
import { airHour, firesOf } from '../fire/index.ts';
import { needOf } from '../needs/index.ts';
import { contextFor } from '../sim/system.ts';
import { castHour } from './cast.ts';
import { overcast } from './overcast.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';

const content = withoutAccidents(game);
const winter = {
  ...content,
  seasons: { ...content.seasons, months: content.seasons.months.map(() => -12) },
};
const sim = createSim(winter);
const DAY = 1440;
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

/** Ledger in a hard winter, on the first day a fire stands in a closed room; a grown founder made
 * a taught fire Gifted lying down in that room at 22:00, its fire out and its air cold. */
function night() {
  const w = createWorld(sim, 'ledger');
  const inRoom = () =>
    firesOf(w).find((f) => {
      const piece = furnitureOf(w).find((p) => p.id === f['piece'])!;
      return !!roomAt(w, winter, piece['x'] as number, piece['y'] as number);
    });
  for (let d = 0; d < 10 && !inRoom(); d++) step(w, sim, DAY);
  const fire = inRoom()!;
  const piece = furnitureOf(w).find((p) => p.id === fire['piece'])!;
  const room = roomAt(w, winter, piece['x'] as number, piece['y'] as number)!;
  const ctx = contextFor(w, sim, giftSystem);
  giftSystem.run!(ctx);
  const p = (w.entities['person'] ?? [])[0]!;
  const hearth = (piece['y'] as number) * w.map.width + (piece['x'] as number);
  const i = room.tiles.find((t) => t !== hearth)!;
  Object.assign(p, { x: i % w.map.width, y: Math.floor(i / w.map.width), z: 0, doing: 'sleep' });
  const g = giftOf(w, p.id)!;
  Object.assign(g, { tier: 'gifted', school: 'fire', power: 4 });
  Object.assign(g, { taught: w.begunEvent, spells: 'kindle|warm_room' });
  Object.assign(fire, { lit: 0, fuel: 0, banked: 0, air: 0, warm: 0, warmBy: 0 });
  w.tick = Math.floor(w.tick / DAY + 1) * DAY + 22 * 60;
  w.systems['weather']!['temp'] = -12;
  const rest = needOf(w, p.id, 'rest')!;
  rest['value'] = 8000;
  return { w, ctx, p, g, fire, i, rest };
}

/** Hours of room air after the fire went out (the air system's hour, alone). */
function airFor(w: World, hours: number): void {
  for (let h = 0; h < hours; h++) {
    w.tick += 60;
    airHour(w, winter);
  }
}

describe('spells at work', () => {
  it('warms the room a fire Gifted sleeps in, in its heat and their rest', () => {
    const { w, ctx, p, g, fire, i, rest } = night();
    castHour(ctx, overcast);
    expect(rest['value']).toBe(8000 - winter.gift.cast.rest);
    expect(fire['warm']).toBeGreaterThan(w.tick);
    const [line] = lines(w, 'gift.cast');
    expect(line!.data['spell']).toBe('warm a room');
    expect(line!.actors).toEqual([p.id]);
    // Once a night: the next hour finds the room already warmed.
    w.tick += 60;
    castHour(ctx, overcast);
    expect(g['casts']).toBe(1);
    airFor(w, 6);
    expect(heatAt(w, winter, i)).toBeGreaterThan(5);
    // Unwarmed, the same room keeps no heat.
    const cold = night();
    cold.g['spells'] = 'kindle';
    castHour(cold.ctx, overcast);
    airFor(cold.w, 6);
    expect(heatAt(cold.w, winter, cold.i)).toBe(0);
  });

  it("never passes a spell's uses a day, but a hard frost on the house pushes one overcast", () => {
    const { w, ctx, p, g, fire, rest } = night();
    // Warm a room is once a day; today's is spent.
    g['castDay'] = Math.floor(w.tick / DAY);
    g['uses'] = 'warm_room=1';
    castHour(ctx, overcast);
    const [over] = lines(w, 'gift.overcast');
    expect(over!.actors).toEqual([p.id]);
    expect(rest['value']).toBe(8000 - winter.gift.cast.rest * winter.gift.cast.over);
    expect(fire['warmBy']).toBe(winter.work.fire.fuels[0]!.heat >> 1);
    // The same frost does not push another.
    Object.assign(fire, { warm: 0 });
    castHour(ctx, overcast);
    expect(lines(w, 'gift.overcast')).toHaveLength(1);
    expect(g['over']).toBe(1);
    // A mild frost is no trouble: spent is spent.
    w.systems['weather']!['temp'] = -1;
    w.systems['weather']!['spell'] = 1;
    castHour(ctx, overcast);
    expect(lines(w, 'gift.overcast')).toHaveLength(1);
  });

  it('keeps kindle to its uses a day at the hearth and a child to their first spell, never over', () => {
    const { w, ctx, g, p, fire } = night();
    Object.assign(fire, { lit: 1, fuel: 100, kind: 'firewood' });
    Object.assign(p, { doing: 'work', job: 'cook' });
    for (let h = 0; h < 6; h++) {
      fire['fuel'] = 100;
      castHour(ctx, overcast);
      w.tick += 1;
    }
    const kindle = winter.abilities.find((a) => a.id === 'kindle')!.effect!.usesPerDay!;
    expect(g['casts']).toBe(kindle);
    expect(fire['fuel']).toBe(100);
    // A fire stocked past a tender's top has nothing to save.
    Object.assign(g, { castDay: -1, casts: 0 });
    fire['fuel'] = winter.work.fire.tend.top + 1;
    castHour(ctx, overcast);
    expect(g['casts']).toBe(0);
    // Only the first kindle is said.
    expect(lines(w, 'gift.cast')).toHaveLength(1);
    // A child lying down in the hard frost: no warm a room (not their first spell), no overcast.
    const kid = night();
    kid.p['born'] = (kid.p['born'] as number) + 40;
    castHour(kid.ctx, overcast);
    Object.assign(kid.g, { castDay: Math.floor(kid.w.tick / 1440), uses: 'kindle=9' });
    Object.assign(kid.p, { doing: 'work', job: 'cook' });
    Object.assign(kid.fire, { lit: 1, fuel: 100, kind: 'firewood' });
    castHour(kid.ctx, overcast);
    expect([kid.g['casts'], kid.g['over']]).toEqual([0, 0]);
  });
});
