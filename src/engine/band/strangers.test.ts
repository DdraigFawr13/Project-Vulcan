// P5.9, P5.14 done-when: every newcomer's arrival line links to the event that sent them, and a
// colony with newcomers ends with each household in its own home, the first house the hall. The
// band's word stands when it agrees; a split goes by the Strangers law, which everyone answers.
// The content is tuned so this happens in weeks, not a year: homes wanted at once, the first
// stranger on the first day, always a couple, the band's leaning set by `weigh`.
import { describe, expect, it } from 'vitest';
import { content as game } from '../../content/index.ts';
import {
  allLines,
  createSim,
  createWorld,
  step,
  submitCommand,
  whyOf,
  withoutAccidents,
  withoutApprentices,
} from '../index.ts';
import { hallOf, homeFor, householdOf, sleepsIn } from '../build/index.ts';
import { memoriesOf } from '../needs/index.ts';
import { stanceOf } from './welcome.ts';

// Without accidents: someone laid up where they fell sleeps outside their home (5B Bundle 2 moved
// anvil/1's first accident into these weeks).
// Without apprentices: one working beside their master (V-189) leaves a home unbuilt by day 20.
// Without illness: the newcomer took the flux on day 12 and lay six days in the mine with their
// bedroll packed, which doubled the wait for everyone abed at home (CI timeouts on #266, #273).
const calm = withoutApprentices(withoutAccidents(game));
const content = { ...calm, health: { ...calm.health, ills: [] } };
const DAY = 1440;
const SEED = 'anvil/1';
const s = content.strangers;
const tuned = (weigh: Partial<typeof s.weigh>) => ({
  ...content,
  strangers: {
    ...s,
    home: { ...s.home, after: 0 },
    couple: 100,
    // The first comes at once (V-399: the day's dice, here certain, with no hall to wait for), and
    // nobody else within the month.
    notice: { ...s.notice, gap: 28 },
    draw: { ...s.draw, base: 100_000, food: [{ days: 0, rate: 100 }], first: { hall: false } },
    weigh: { ...s.weigh, ...weigh },
  },
});
// Homes take a tenth of the work and goods (at least one of each): six homes raised in turn were
// this run's long wait, and the test is of who moves in, not of how a wall goes up
// (build/houses.test.ts). Each is still sited, supplied and built.
const quickHomes = (c: typeof content): typeof content => ({
  ...c,
  buildings: {
    ...c.buildings,
    parts: c.buildings.parts.map((x) => ({
      ...x,
      minutes: Math.ceil(x.minutes / 10),
      cost: Math.ceil(x.cost / 10),
    })),
  },
});
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const people = (w: World, status: string) =>
  (w.entities['person'] ?? []).filter((p) => p['status'] === status);

describe('strangers and homes', () => {
  it('a welcome couple stays with a reason cited, and every household ends in its own home', () => {
    const c = quickHomes(tuned({ start: 20 }));
    const sim = createSim(c);
    const w = createWorld(sim, SEED);
    // Each arrival's chain is read the day it comes (the log keeps a window); the homes get up to
    // 12 days (all six stood by day 6 on 2026-12-02), then a night to sleep in.
    let days = 0;
    for (; days < 20 && !lines(w, 'people.strangerCame').length; days += 1) step(w, sim, DAY);
    const came = lines(w, 'people.strangerCame');
    expect(came.length).toBeGreaterThan(0);
    for (const line of came) {
      const why = whyOf(w, line.id).map((x) => x.event.type);
      expect(why).toContain('people.drawn');
    }
    const housed = () => people(w, 'alive').every((p) => homeFor(w, p.id)?.['state'] === 'built');
    for (; days < 12 && !housed(); days += 1) step(w, sim, DAY);
    step(w, sim, DAY);
    // Someone out on a trip carries their bedroll in their pack, so wait until each has it laid in
    // their own home.
    const abed = () =>
      people(w, 'alive').every((p) => sleepsIn(w, c, p.id)?.id === homeFor(w, p.id)?.id);
    for (days += 1; days < 16 && !abed(); days += 1) step(w, sim, DAY);
    expect(lines(w, 'people.strangerCame')).toHaveLength(came.length);
    expect(lines(w, 'people.strangerStays').length).toBe(came.length);
    // Each household sleeps in its own home; the couple shares one; the first house is the hall.
    const alive = people(w, 'alive');
    expect(alive.length).toBe(5 + 2 * came.length);
    for (const p of alive) {
      const home = homeFor(w, p.id);
      expect(home?.['state'], p['name'] as string).toBe('built');
      expect(sleepsIn(w, c, p.id)?.id, p['name'] as string).toBe(home!.id);
    }
    const newcomer = alive.find((p) => p['partner'])!;
    expect(householdOf(w, newcomer.id)).toHaveLength(2);
    expect(homeFor(w, newcomer['partner'] as number)!.id).toBe(homeFor(w, newcomer.id)!.id);
    expect(hallOf(w)).toBeDefined();
    const hall = lines(w, 'build.hall')[0]!;
    expect(whyOf(w, hall.id).map((x) => x.event.type)).toContain('people.movedHome');
    const wants = new Set(lines(w, 'people.wantsHome').map((e) => e.id));
    for (const sited of lines(w, 'build.homeSited'))
      expect(sited.causes.some((id) => wants.has(id))).toBe(true);
  });

  it('a band that agrees turns a stranger away whatever the law, and they walk off', () => {
    const c = tuned({ start: -20 });
    const sim = createSim(c);
    const w = createWorld(sim, SEED);
    submitCommand(w, { tick: w.tick, kind: 'setLaw', data: { law: 'strangers', setting: 'open' } });
    step(w, sim, 8 * DAY);
    expect(lines(w, 'people.strangerTurnedAway').length).toBeGreaterThan(0);
    expect(lines(w, 'people.strangerStays')).toHaveLength(0);
    // The law did not come into it: nobody answered it.
    expect((w.entities['answer'] ?? []).filter((a) => a['law'] === 'strangers')).toHaveLength(0);
    expect(people(w, 'stranger').filter((p) => (p['waits'] as number) >= 0)).toHaveLength(0);
    expect(people(w, 'gone').length).toBeGreaterThan(0);
  });

  it('a split band is settled by the law, which each answers; who spoke for one turned away remembers it', () => {
    for (const setting of ['closed', 'open']) {
      const c = tuned({ start: 0, same: 40, other: -40, kinFirst: 0 });
      const sim = createSim(c);
      const w = createWorld(sim, SEED);
      submitCommand(w, { tick: w.tick, kind: 'setLaw', data: { law: 'strangers', setting } });
      // Walk on until the stranger waits at the green, then make one of the band their kin.
      let lead: (typeof w.entities)['person'][number] | undefined;
      for (let m = 0; m < 20 * DAY && !lead; m += 1) {
        step(w, sim, 1);
        lead = people(w, 'stranger').find((p) => (p['waits'] as number) > 0);
      }
      expect(lead).toBeDefined();
      const band = people(w, 'alive');
      const other = c.cultures.find((x) => x.id !== lead!['culture'])!.id;
      band.forEach((p, k) => (p['culture'] = k === 0 ? (lead!['culture'] as string) : other));
      step(w, sim, DAY);
      const answers = (w.entities['answer'] ?? []).filter((a) => a['law'] === 'strangers');
      expect(answers).toHaveLength(band.length);
      // What speaks for the stranger speaks for a law that let them in, against one that did not
      // (V-406), and an answer's line gives only its own side.
      for (const a of answers) {
        const [pro, con] = [(a['pro'] as string).split('|'), (a['con'] as string).split('|')];
        const kin = a['person'] === band[0]!.id;
        const own = (setting === 'open') === kin ? pro : con;
        expect(own).toContain(kin ? 'one of their own people' : 'another people');
        const said = lines(w, 'law.answered').find((e) => e.id === a['line'])!;
        const side = a['answer'] === 'obeys' ? pro : con;
        const reasons = String(said.data['reasons']);
        expect([...side, 'no more to it', 'it asks too much']).toSatisfy((all: string[]) =>
          all.some((r) => reasons.startsWith(r)),
        );
      }
      if (setting === 'closed') {
        const away = lines(w, 'people.strangerTurnedAway')[0]!;
        expect(away.data['why']).toContain('Closed');
        const kept = memoriesOf(w, band[0]!.id).map((m) => m['memory']);
        expect(kept).toContain(s.memories.turned);
      } else {
        expect(lines(w, 'people.strangerStays')[0]!.data['why']).toContain('Open door');
      }
    }
  });

  it('a newcomer brings the skill their home is known for, and the band weighs it', () => {
    const c = tuned({});
    const known = c.strangers.known;
    for (const seed of ['anvil/1', 'anvil/2', 'anvil/3', 'anvil/4', 'anvil/5', 'anvil/6']) {
      const sim = createSim(c);
      const w = createWorld(sim, seed);
      let lead: (typeof w.entities)['person'][number] | undefined;
      for (let h = 0; h < 20 * 24 && !lead; h += 1) {
        step(w, sim, 60);
        lead = people(w, 'stranger').find((p) => p['known']);
      }
      if (!lead) continue;
      const skill = lead['known'] as string;
      const rows = (w.entities['skill'] ?? []).filter((r) => r['person'] === lead!.id);
      const mine = rows.find((r) => r['skill'] === skill)!;
      const level = mine['level'] as number;
      expect(level).toBeGreaterThanOrEqual(known.level[0]!);
      expect(level).toBeLessThanOrEqual(known.level[1]!);
      expect(mine['potential'] as number).toBeGreaterThanOrEqual(level + known.reach);
      // Nobody able in it: the band hears the skill; someone able, and it is not mentioned.
      const band = people(w, 'alive');
      const mark = (n: number) =>
        (w.entities['skill'] ?? [])
          .filter((r) => r['skill'] === skill && band.some((q) => q.id === r['person']))
          .forEach((r, k) => (r['level'] = k === 0 ? n : 0));
      const says = () =>
        stanceOf(w, c, band[0]!, lead!, true).pros.some((x) => /nobody here/.test(x));
      mark(c.band.able - 1);
      expect(says()).toBe(true);
      mark(c.band.able);
      expect(says()).toBe(false);
      return;
    }
    throw new Error('no seed gave a newcomer from a place known for a skill');
  });
});
