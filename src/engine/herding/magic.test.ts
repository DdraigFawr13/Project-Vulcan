// P8 Slice 8 done-when (V-443, docs/MAGIC_IN_THE_FIGHT.md): a Gifted casts in a fight only once they
// chose to stand and as the Strange ways law allows; each fighting cast is told and seen; reaching
// past their strength turns raiders, harms the valley's things and tolls; no child casts.
import { describe, expect, it } from 'vitest';
import { greenOf } from '../build/index.ts';
import { house } from '../build/testhouse.ts';
import { blazeNow, strayFlame } from '../blaze/index.ts';
import { content as game } from '../../content/index.ts';
import { addEntity } from '../entity/index.ts';
import { layItem } from '../goods/index.ts';
import { memoriesOf, needOf } from '../needs/index.ts';
import { castsToday, fightSpellOf, reachInFight } from '../gift/index.ts';
import type { EntityRow, WorldState } from '../core/index.ts';
import { fightRaid } from './raid.ts';
import { weigh } from './courage.ts';
import { contextFor } from '../sim/system.ts';
import { always, makeGifted, setLaw, stage, type Stage } from './testbout.ts';

const REST = 9000;
const rest = (w: WorldState, p: EntityRow) => needOf(w, p.id, 'rest')!['value'] as number;
const holds = (w: WorldState, p: EntityRow, memory: string) =>
  memoriesOf(w, p.id).some((m) => m['memory'] === memory);
const lines = (w: WorldState, type: string) => w.log.filter((e) => e.type === type);
const cast = (s: ReturnType<typeof stage>) => (s.g['casts'] as number) > 0;

/** Three stand against six who never hit, their gift known and welcome. */
const open = (school: string, spells: string, more: Partial<Stage> = {}) =>
  stage({
    ...{ content: game, context: contextFor },
    stand: 3,
    raiders: 6,
    strike: 0,
    seen: true,
    school,
    spells,
    ...more,
  });

describe('the small fighting spells (q1)', () => {
  it('flame lash burns a raider from a few steps off, for rest and a cast of the day', () => {
    const s = open('fire', 'flame_lash', { dials: always(100) });
    const { text, line } = s.fight();
    expect(text).toMatch(/flame lash caught R\d \(a \w+ wound/);
    expect(rest(s.w, s.p)).toBeLessThanOrEqual(REST - s.content.gift.cast.rest);
    const day = Math.floor(s.w.tick / 1440);
    const { left, most } = castsToday(s.content, s.g, day);
    expect(left).toBe(most - (s.g['casts'] as number));
    // Those who saw it have it from the fight's own line; no line of its own is written.
    expect(lines(s.w, 'gift.seen')[0]!.causes).toContain(line);
    expect(lines(s.w, 'gift.cast')).toEqual([]);
    expect(s.g['castLine']).toBe(line);
    expect(holds(s.w, s.folk[1]!, 'stood-by-gift')).toBe(true);
    expect(holds(s.w, s.p, 'stood-by-gift')).toBe(false);
  });

  it('slick ground keeps two foes from striking', () => {
    // Five casts are all of a day's.
    const two = { raiders: 2, strike: 100, stand: 1, rounds: 5 };
    const s = open('water', 'slick_ground', two);
    s.fight();
    expect(s.w.entities['wound'] ?? []).toEqual([]);
    const without = open('water', 'read_rain', two);
    without.fight();
    expect((without.w.entities['wound'] ?? []).length).toBeGreaterThan(0);
  });

  it('grip of the earth holds foes fast and falter turns them, unhurt, half gone and it is over', () => {
    for (const [school, spell, memory] of [
      ['earth', 'earth_grip', 'saw-gift-good'],
      ['mind', 'falter', 'saw-mind-turned'],
    ] as const) {
      const s = open(school, spell, { raiders: 2, dials: always(100) });
      const got = s.fight();
      expect(got.ended).toBe('broke');
      expect(got.why).toBe(s.content.fight.magic.words['why.gone']);
      expect(got.off).toBe(1);
      // All who see a mind turned are uneasy, whatever their people.
      if (school === 'mind') expect(s.folk.slice(1).every((q) => holds(s.w, q, memory))).toBe(true);
    }
  });

  it('those held fast carry nothing home, even when the field is lost', () => {
    const s = open('earth', 'earth_grip', { stand: 1, strike: 100, dials: always(100) });
    const got = s.fight();
    expect(got.ended).toBe('won');
    expect(got.off).toBeGreaterThan(0);
  });

  it('buffet throws blows wide', () => {
    const hits = (spell: string) => {
      const s = open('air', spell, { raiders: 9, strike: 100, dials: always(1), rounds: 5 });
      s.fight();
      return (s.w.entities['wound'] ?? []).length;
    };
    expect(hits('buffet')).toBe(0);
    expect(hits('read_sky')).toBeGreaterThan(3);
  });

  it('staunch keeps one beside them standing who was cut deep', () => {
    const s = open('life', 'staunch', { stand: 6, raiders: 9, strike: 100 });
    const { text } = s.fight();
    expect(text).toMatch(/(\w+) was cut deep, and \w+ staunched it, so \1 stood/);
    const seen = lines(s.w, 'gift.seen')[0]!;
    expect(seen.data['helps']).toBeGreaterThan(0);
  });
});

describe('when they cast (q2)', () => {
  const never: Partial<Stage> = { strike: 0 };
  it('from the first blow only where the gift is welcome and no secret', () => {
    const known = (more: Partial<Stage>) => {
      const s = open('air', 'buffet', { ...never, ...more });
      s.fight();
      return cast(s);
    };
    expect(known({ ways: 'welcome' })).toBe(true);
    expect(known({ ways: 'welcome', seen: false })).toBe(false);
    expect(known({ ways: 'watch' })).toBe(false);
    expect(known({ ways: 'drive' })).toBe(false);
  });

  it('else once someone beside them is hurt, and the Watch never hears of it', () => {
    const s = open('fire', 'flame_lash', { ways: 'watch', raiders: 9, strike: 50, stand: 6 });
    s.fight();
    expect(cast(s)).toBe(true);
    expect(lines(s.w, 'gift.seen')).toHaveLength(1);
    expect(s.g['outsideLine']).toBe(0);
    // Alone, nobody is beside them to be hurt.
    const lone = open('fire', 'flame_lash', { ways: 'watch', strike: 100, stand: 1 });
    lone.fight();
    expect(cast(lone)).toBe(false);
  });

  it('never a child, nor one who did not stand', () => {
    const s = open('fire', 'flame_lash', { strike: 60, raiders: 9 });
    s.p['born'] = 9999; // a child now, whoever they were
    s.fight();
    expect(cast(s)).toBe(false);
    expect(s.g['over']).toBe(0);
    expect(fightSpellOf(s.ctx, s.p)).toBeUndefined();
    expect(reachInFight(s.ctx, s.p, [])).toBeUndefined();
    const wounded = (s.w.entities['wound'] ?? []).map((x) => x['person']);
    expect(wounded).not.toContain(s.p.id);
    const away = open('fire', 'flame_lash', { strike: 60, raiders: 9 });
    away.fight(away.folk.slice(1));
    expect(cast(away)).toBe(false);
  });

  it('one who fears that magic is less willing to stand beside it, under Welcome alone', () => {
    const s = open('fire', 'flame_lash');
    const [p, q] = s.folk as [EntityRow, EntityRow];
    q['culture'] = 'skarn'; // a wary people
    const story = s.w.entities['story']!.at(-1)!;
    const tale = { person: q.id, story: story.id, level: 1, teller: 0, line: story['event'] };
    addEntity(s.w, 'tale', { ...tale, heard: 1, day: 1 } as never);
    const c = s.content.fight.courage;
    const brave = {
      ...s.ctx,
      content: { ...s.content, fight: { ...s.content.fight, courage: { ...c, stand: 1000 } } },
    };
    const why = () => weigh(brave, q, [p], [], 1).why.join();
    expect(why()).toContain(`fears ${p['name'] as string}'s magic`);
    setLaw(s.w, 'strange-ways', 'watch');
    expect(why()).not.toContain('magic');
  });
});

describe('reaching too far (q3) and the untaught (q4)', () => {
  /** Two of three fall in time against many who always hit. */
  const losing = { stand: 5, raiders: 12, strike: 80 };
  /** Untaught gifts break out whenever one falls beside them. */
  const surely = (s: ReturnType<typeof stage>) => {
    const { gift } = s.content;
    const outburst = { ...gift.outburst, chance: 100 };
    Object.assign(s.ctx, { content: { ...s.content, gift: { ...gift, outburst } } });
    return s;
  };

  it('once a fight, tired or not, drives off about half, harms things, never people, and tolls', () => {
    const s = open('earth', 'earth_grip', losing);
    needOf(s.w, s.p.id, 'rest')!['value'] = 1600; // too tired for a small spell
    const h = house(s.w, s.content, 0, 0, 'wall-stone');
    Object.assign(s.p, { x: (h['x'] as number) + 1, y: (h['y'] as number) + 1 });
    const { text, off, line } = s.fight();
    expect(cast(s)).toBe(false);
    expect(text.match(/reached past/g)).toHaveLength(1);
    expect(text).toContain('a wall cracked');
    expect(off).toBeGreaterThan(1);
    expect(s.g['over']).toBe(1);
    expect(s.g['overLine']).toBe(line);
    expect(holds(s.w, s.p, s.content.gift.cast.toll)).toBe(true);
    expect(rest(s.w, s.p)).toBeLessThanOrEqual(1600 - 3 * s.content.gift.cast.rest);
    const walls = s.w.entities['plan']!.filter((x) => x['part'] === 'wall-stone');
    expect(walls.filter((x) => x['state'] !== 'built')).toHaveLength(1);
    // Every wound is a raider's blow.
    const wounds = s.w.entities['wound'] ?? [];
    expect(wounds.length).toBe(text.match(/R\d+ struck/g)!.length);
  });

  it('is reached for as soon as kin fall, though most still hold', () => {
    const reached = (kin: boolean) =>
      Array.from({ length: 12 }, (_, skip) => {
        const s = open('air', 'buffet', { stand: 5, raiders: 12, strike: 20 });
        for (let i = 0; i < skip; i += 1) s.ctx.rng().int(100);
        if (kin) for (const q of s.folk.slice(1)) q['mother'] = s.p.id;
        const [before] = s.fight().text.split('reached past');
        // How many had broken when they reached, if they did.
        return s.g['over'] ? before!.match(/broke and ran/g)!.length : 9;
      });
    expect(Math.min(...reached(true))).toBe(1);
    expect(Math.min(...reached(false))).toBeGreaterThan(1);
  });

  it('is reached for once, even when one great beast stands its ground', () => {
    const foe = { event: 'raid.fought', kind: 'below', counts: 9, tough: 3, harm: 'was struck' };
    const beast = { raiders: 1, foe: { ...foe, words: game.host.words }, rounds: 12 };
    const stood = Array.from({ length: 24 }, (_, skip) => {
      const s = open('air', 'buffet', { ...beast, stand: 3, strike: 100, dials: always(100) });
      // Other dice.
      for (let i = 0; i < skip; i += 1) s.ctx.rng().int(100);
      const { text } = s.fight();
      expect((text.match(/reached past/g) ?? []).length).toBe(s.g['over']);
      expect(s.g['over']).toBeLessThan(2);
      return text.includes(game.fight.magic.words['gone.none']!);
    });
    expect(stood).toContain(true);
  });

  it('is never reached for while they hold', () => {
    const s = open('earth', 'earth_grip', { strike: 0, raiders: 9, dials: always(1) });
    expect(s.fight().text).not.toContain('reached past');
    expect(s.g['over']).toBe(0);
  });

  it('an untaught gift may break out as one falls beside them, even one that broke out before', () => {
    const s = surely(open('water', '', losing));
    s.g['burst'] = 1;
    const { text, line, off } = s.fight();
    expect(text.match(/gift broke out/g)).toHaveLength(1);
    expect(off).toBeGreaterThan(0);
    expect(s.g['burst']).toBe(line);
    // All who stood there saw it, as they would a spell.
    expect(lines(s.w, 'gift.seen')[0]!.data['spell']).toBe('a flood');
    expect(s.g['fought']).toBe(line);
    expect(s.g['over']).toBe(0);
  });

  it('two gifts of one school let loose in one fight never fall on the same house', () => {
    const s = surely(open('fire', 'flame_lash', { ...losing, seen: false }));
    for (const q of s.folk.slice(1)) makeGifted(s.w, q, 'fire', '');
    const h = house(s.w, s.content, 0, 0);
    const inside = { x: (h['x'] as number) + 1, y: (h['y'] as number) + 1 };
    for (const q of s.folk) Object.assign(q, inside);
    layItem(s.w, { kind: 'barley', count: 9, ...inside, z: 0, made: s.w.begunEvent });
    const { text } = s.fight();
    expect(text).toContain('gift broke out');
    expect(text).toContain('reached past');
    expect(text.match(/took the thatch|burnt \d/g)).toHaveLength(2);
    expect(text).toContain('nothing near took harm');
    expect(h['roof']).toBe('');
  });

  it('nor does the flame of one who also reached go astray any less', () => {
    const { blaze } = game;
    const things = { ...blaze.things, thatch: { ...blaze.things['thatch']!, dry: 1 } }; // surely
    const content = { ...game, blaze: { ...blaze, things } };
    const s = open('fire', 'flame_lash', { ...losing, strike: 30, content, dials: always(0) });
    house(s.w, s.content, 0, 0);
    house(s.w, s.content, 5, 0);
    for (const q of s.folk.slice(1)) q['mother'] = s.p.id; // reached for as soon as one falls
    Object.assign(s.w.systems['weather']!, { dryRun: 5, wet: 0, gale: 0 });
    s.w.map.snowLie.fill(0);
    const { x, y } = greenOf(s.w);
    for (const q of s.w.entities['person']!) Object.assign(q, { x: x + 4, y: y + 6 });
    Object.assign(s.at, { x: x + 4, y: y + 6 });
    expect(s.fight().text).toContain('reached past');
    expect(blazeNow(s.w)).toBeDefined();
  });
});

describe('what those who see it are told', () => {
  it('is nothing of a spell that would not come', () => {
    const s = open('fire', 'flame_lash');
    const { callings } = s.content.callings;
    const burnt = callings.find((c) => c.id === 'burnt-out')!;
    const stages = burnt.stages.map((x) => ({ ...x, acts: { ...x.acts, fizzle: 100 } }));
    const all = callings.map((c) => (c === burnt ? { ...c, stages } : c));
    const content = { ...s.content, callings: { ...s.content.callings, callings: all } };
    Object.assign(s.ctx, { content });
    const row = { person: s.p.id, path: 'burnt-out', stage: 0, since: 0, line: 1, opened: 1 };
    addEntity(s.w, 'path', {
      ...{ ...row, how: '', fed: 0, feedLine: 0, known: 0, seen: 0, rich: 0 },
      ...{ ended: 0, end: '', about: 0 },
    });
    expect(s.fight().text).toContain('reached for flame lash, but it would not come');
    expect(lines(s.w, 'gift.seen')).toEqual([]);
    expect(s.g['fought']).toBe(0);
    expect(rest(s.w, s.p)).toBeLessThan(REST);
  });

  it('is a mind turned only when one was', () => {
    for (const chance of [0, 100]) {
      const s = open('mind', 'falter', { dials: always(chance) });
      s.fight();
      expect(holds(s.w, s.folk[1]!, 'saw-mind-turned')).toBe(chance > 0);
    }
  });
});

describe('other foes', () => {
  const kind = (id: string, tough = 1) => ({
    ...{ event: 'raid.fought', kind: id, counts: 1, tough, harm: 'was struck' },
  });

  it('fire lays the walking dead down and puts beasts to flight; no mind is there to turn', () => {
    const words = game.host.words;
    const dead = open('fire', 'flame_lash', {
      foe: { ...kind('host'), words },
      dials: always(100),
    });
    dead.fight();
    expect(dead.raiders.some((r) => r['state'] === 'down')).toBe(true);
    const beasts = open('fire', 'flame_lash', {
      foe: { ...kind('below'), words },
      dials: always(100),
    });
    const got = beasts.fight();
    expect(got.off).toBeGreaterThan(0);
    expect(got.text).toContain('fled from');
    const mind = open('mind', 'falter', { foe: { ...kind('host'), words } });
    mind.fight();
    expect(cast(mind)).toBe(false);
  });

  it('a lone outlaw gets one try, and only where the gift is welcome', () => {
    const duel = (ways: string, chance: number) => {
      const s = open('air', 'buffet', { ways, dials: always(chance) });
      const [p, o] = s.folk as [EntityRow, EntityRow];
      for (const t of s.w.entities['tale'] ?? []) t['person'] = 0;
      const out = fightRaid(s.ctx, o, s.at, [p], 'grain', 0);
      return { s, out, text: String(lines(s.w, 'outlaw.fought')[0]!.data['fight']) };
    };
    const won = duel('welcome', 100);
    expect(won.out!.ended).toBe('fled');
    expect(won.text).toContain('cast buffet, and');
    expect(won.s.g['casts']).toBe(1);
    expect(duel('welcome', 1).s.g['casts']).toBe(1);
    expect(duel('watch', 100).s.g['casts']).toBe(0);
  });
});

describe('a stray flame', () => {
  it('may light dry thatch near by, never a house with someone in it', () => {
    const lit = (inside: boolean, dry = true) => {
      const s = open('fire', 'flame_lash');
      const h = house(s.w, s.content, 0, 0);
      const at = { x: (h['x'] as number) - 1, y: h['y'] as number };
      for (const q of s.w.entities['person']!) Object.assign(q, { x: at.x - 20, y: at.y });
      if (inside) Object.assign(s.p, { x: at.x + 2, y: at.y + 2 });
      Object.assign(s.w.systems['weather']!, { dryRun: 5, wet: dry ? 0 : 1, gale: 0 });
      s.w.map.snowLie.fill(0);
      for (let i = 0; i < 60 && !blazeNow(s.w); i += 1) strayFlame(s.ctx, at, 4, s.p.id, 0);
      return !!blazeNow(s.w);
    };
    expect(lit(false)).toBe(true);
    expect(lit(true)).toBe(false);
    expect(lit(false, false)).toBe(false);
  });
});
