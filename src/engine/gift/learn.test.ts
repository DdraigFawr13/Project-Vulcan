// P7 Slice 2 done-when (PHASE_7.md, V-330): an untaught Gifted child knows no spell; every
// teaching names its teacher; a hedge-witch comes only on word of a seen sign or to a green within
// a morning's walk of an aura spot. Also: a sign is seen and held as a tale; an outburst harms
// things never people, once a life, never from a child; a Gifted teacher takes their own child.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import { comes, witchesCome } from '../asks/witch.ts';
import { greenOf } from '../build/index.ts';
import {
  allLines,
  clockAt,
  createSim,
  createWorld,
  emit,
  streamFor,
  templatesOf,
  type EngineContent,
  type EntityRow,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';
import { bondsDay } from './bonds.ts';
import { giftSystem } from './system.ts';
import { giftOf } from './tables.ts';
import { witchReason } from './witch.ts';

type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);

/** Lessons of 2 hours; a sign every hour; an outburst at every strain; she always comes. */
const quick: EngineContent = {
  ...content,
  gift: {
    ...content.gift,
    learn: { ...content.gift.learn, hours: 2 },
    signs: { ...content.gift.signs, perHours: 1 },
    outburst: { ...content.gift.outburst, chance: 100 },
    witch: { ...content.gift.witch, odds: 100 },
  },
};

function valley(c: EngineContent = quick) {
  const sim = createSim(c);
  const w = createWorld(sim, 'smoke/1');
  const ctx = contextFor(w, sim, giftSystem);
  giftSystem.run!(ctx);
  // The first three of the band are made Gifted of life, power 4, untaught.
  const folk = (w.entities['person'] ?? []).slice(0, 3);
  for (const p of folk)
    Object.assign(giftOf(w, p.id)!, { tier: 'gifted', school: 'life', power: 4 });
  for (const p of w.entities['person'] ?? []) p['doing'] = 'work';
  return { w, ctx, folk };
}

/** Puts `p` beside `q`. */
const beside = (p: EntityRow, q: EntityRow) =>
  Object.assign(p, { x: (q['x'] as number) + 1, y: q['y'], z: q['z'] });

describe('learning the gift', () => {
  it('leaves an untaught child with no spell, and a staying hedge-witch teaches, named', () => {
    const { w, ctx, folk } = valley();
    const pupil = folk[0]!;
    pupil['born'] = clockAt(w.tick, quick.calendar).year - 6;
    const g = giftOf(w, pupil.id)!;
    for (let h = 0; h < 6; h++) giftSystem.run!(ctx);
    expect([g['taught'], g['spells']]).toEqual([0, '']);
    expect(lines(w, 'gift.taught')).toHaveLength(0);
    const rng = streamFor({ seed: 'witch-test', rng: {} }, 'asks');
    const why = { school: g['school'] as string, cite: w.begunEvent, why: 'test' };
    const witch = comes(ctx, rng, why)!;
    expect(lines(w, 'witch.came')).toHaveLength(1);
    // Taken in for the season, beside her pupil.
    Object.assign(witch, { status: 'alive', guest: w.tick + 100_000, doing: 'work' });
    beside(witch, pupil);
    giftSystem.run!(ctx);
    giftSystem.run!(ctx);
    const [taught] = lines(w, 'gift.taught');
    expect(taught!.data['teacher']).toBe(witch['name']);
    expect(taught!.causes).toContain(witch['arrived'] as number);
    expect(g['spells']).not.toBe('');
    expect(g['by']).toBe(witch.id);
    // She teaches only what she knows: with one spell, the pupil learns no second.
    giftOf(w, witch.id)!['spells'] = g['spells'] as string;
    for (let h = 0; h < 4; h++) giftSystem.run!(ctx);
    expect(lines(w, 'gift.spell')).toHaveLength(0);
  });

  it('brings a hedge-witch only on word of a seen sign or to a green near an aura spot', () => {
    const { w, ctx, folk } = valley();
    w.map.auraSpots = [];
    for (const g of w.entities['gift'] ?? []) g['signLine'] = 0;
    expect(witchReason(w, quick)).toBeUndefined();
    // The right hour of a spring month's first day in a year she may come.
    let t = w.tick;
    for (; ; t += 60) {
      const c = clockAt(t, quick.calendar);
      if (
        c.year >= quick.gift.witch.from &&
        c.day === 1 &&
        quick.gift.witch.months.includes(c.month)
      )
        if (c.hour === quick.strangers.draw.hour && c.minute === 0) break;
    }
    w.tick = t;
    expect(witchesCome(ctx, 0)).toBe(0);
    // A sign someone saw: she comes for its school, citing it.
    const g = giftOf(w, folk[0]!.id)!;
    const sign = emit(w, templatesOf(quick.events), 'gift.sign', {
      actors: [folk[0]!.id],
      data: { name: 'x', sign: 'y', seen: 'z' },
    });
    g['signLine'] = sign;
    expect(witchReason(w, quick)!.school).toBe(g['school']);
    expect(witchesCome(ctx, 0)).toBeGreaterThan(0);
    expect(lines(w, 'witch.came')[0]!.causes).toEqual([sign]);
    // No sign, but a spring by the green: the spring's school.
    g['signLine'] = 0;
    const green = greenOf(w);
    w.map.auraSpots = [
      { school: 'water', site: 'spring', x: green.x + 5, y: green.y, z: 0, strength: 80 },
    ];
    expect(witchReason(w, quick)!.school).toBe('water');
  });

  it('shows a sign to whoever is near, held as a tale', () => {
    const { w, ctx, folk } = valley();
    const [p, q] = folk;
    beside(q!, p!);
    giftSystem.run!(ctx);
    const sign = lines(w, 'gift.sign').find(
      (e) => e.actors[0] === p!.id && e.actors.includes(q!.id),
    );
    expect(sign).toBeDefined();
    expect(giftOf(w, p!.id)!['signLine']).toBeGreaterThan(0);
  });

  it('breaks out once under grief, harming no one, and never from a child', () => {
    const { w, ctx, folk } = valley();
    const [p, dead, child] = folk;
    const g = giftOf(w, p!.id)!;
    Object.assign(g, { school: 'mind' });
    dead!['partner'] = p!.id;
    p!['partner'] = dead!.id;
    Object.assign(child!, { born: clockAt(w.tick, quick.calendar).year, mother: dead!.id });
    giftOf(w, child!.id)!['school'] = 'mind';
    beside(child!, p!);
    const t = templatesOf(quick.events);
    const died = emit(w, t, 'health.died', {
      actors: [dead!.id],
      data: { name: 'x', where: '', cause: '' },
    });
    dead!['status'] = 'dead';
    const hurt = lines(w, 'health.hurt').length;
    giftSystem.run!(ctx);
    const out = lines(w, 'gift.outburst');
    expect(out.map((e) => e.actors[0])).toEqual([p!.id]);
    expect(out[0]!.causes).toContain(died);
    expect(lines(w, 'health.hurt')).toHaveLength(hurt);
    const dread = (id: number) =>
      (w.entities['memory'] ?? []).some((m) => m['person'] === id && m['memory'] === 'dread-day');
    expect(dread(child!.id)).toBe(false);
    emit(w, t, 'defy.brawled', {
      actors: [p!.id],
      data: { name: 'x', other: 'y', days: '', why: '' },
    });
    giftSystem.run!(ctx);
    expect(lines(w, 'gift.outburst')).toHaveLength(1);
  });

  it('has a taught Gifted take their own child as a pupil, not a stranger, by custom', () => {
    const { w, ctx, folk } = valley();
    const [t, stranger, child] = folk;
    const tg = giftOf(w, t!.id)!;
    for (const q of [stranger!, child!]) giftOf(w, q.id)!['school'] = tg['school'] as string;
    const first = quick.abilities.find((a) => a.school === tg['school'])!.id;
    Object.assign(tg, { taught: w.begunEvent, spells: first });
    bondsDay(ctx);
    expect(lines(w, 'gift.bond')).toHaveLength(0);
    child!['mother'] = t!.id;
    bondsDay(ctx);
    const [bond] = lines(w, 'gift.bond');
    expect(bond!.actors).toEqual([t!.id, child!.id]);
    beside(child!, t!);
    giftSystem.run!(ctx);
    giftSystem.run!(ctx);
    expect(lines(w, 'gift.taught').at(-1)!.data['teacher']).toBe(t!['name']);
  });
});
