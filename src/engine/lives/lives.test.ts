// Phase 8P Slice 6 (V-420): a moment is kept on the life of whoever it happened to, one event told
// once, and nothing secret about a child; its words and "why?" are there a year later; the dead the
// valley doesn't tell of are let go; keeping lives changes no history; and who comes next.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  alive,
  createSim,
  createWorld,
  lifeStory,
  livesSystem,
  momentsOf,
  mostToTell,
  nextAfter,
  renderEvent,
  step,
  SYSTEMS,
  TICKS_PER_DAY,
  whyOf,
  type EntityRow,
} from '../index.ts';
import { contextFor } from '../sim/system.ts';

const founded = createWorld(createSim(content), 'smoke/2');

/** A new valley where from now on only the lives system runs, so a year is one midnight. */
function valley() {
  const w = structuredClone(founded);
  const sim = createSim(
    content,
    [
      ...SYSTEMS.map((s) => ({
        id: s.id,
        every: s.every,
        tables: s.tables ?? {},
        emits: s.emits ?? [],
      })),
      livesSystem,
    ].filter((s, i, all) => all.findLastIndex((o) => o.id === s.id) === i),
  );
  const ctx = contextFor(w, sim, livesSystem);
  const [a, b, c, d] = alive(w) as [EntityRow, EntityRow, EntityRow, EntityRow];
  const name = (p: EntityRow) => p['name'] as string;
  /** Writes a line and lets the minute pass. */
  const tell = (
    type: string,
    who: EntityRow[],
    data: Record<string, string | number> = {},
    causes: number[] = [],
  ) => {
    const line = ctx.emit(type, { actors: who.map((p) => p.id), data, causes });
    step(w, sim, 1);
    return line;
  };
  const texts = (p: EntityRow) => momentsOf(w, content, p.id).map((m) => m.text);
  const later = (days: number) => {
    w.tick = (Math.floor(w.tick / TICKS_PER_DAY) + days) * TICKS_PER_DAY - 1;
    step(w, sim, 1);
  };
  const die = (p: EntityRow, cause = 'The fever took him.') => {
    p['status'] = 'dead';
    return tell('health.died', [p], { name: name(p), where: 'in his bed', cause });
  };
  step(w, sim, 1);
  return { w, sim, a, b, c, d, name, tell, texts, later, die };
}

const path = (p: EntityRow, opened: number, row: Record<string, string | number> = {}) => ({
  ...{ person: p.id, path: 'schemer', stage: 0, since: 0, line: opened, opened, how: '', fed: 0 },
  ...{ feedLine: 0, known: 0, seen: 0, rich: 0, ended: 0, end: '', about: 0, ...row },
});

describe('whose moment it is', () => {
  it('goes to the caster, not to those who saw', () => {
    const { a, b, tell, texts, name } = valley();
    const data = { seers: name(b), name: name(a), spell: 'Kindle', outside: '', helped: '' };
    tell('gift.seen', [a, b], data);
    expect(texts(a)).toEqual([expect.stringContaining(`${name(b)} saw`)]);
    expect(texts(b)).toEqual([]);
  });

  it("is a partner's and a parent's too when someone dies, and nobody's who is gone", () => {
    const { a, b, c, d, name, die, texts } = valley();
    Object.assign(a, { partner: b.id, mother: c.id, father: d.id, sex: 'm' });
    Object.assign(b, { partner: a.id, sex: 'f' });
    Object.assign(d, { status: 'gone' });
    die(a);
    expect(texts(a)).toEqual(['He died in his bed. The fever took him.']);
    expect(texts(b)).toEqual([`Her husband, ${name(a)}, died.`]);
    expect(texts(c)[0]).toContain(`son, ${name(a)}, died.`);
    expect(texts(d)).toEqual([]);
  });

  it('tells one event once: the wolf, not its bite too', () => {
    const { a, name, tell, texts } = valley();
    const elder = { name: name(a), why: 'x' };
    for (let k = 0; k < 2; k += 1) tell('colony.elder', [a], elder);
    expect(texts(a)[1]).toContain('elder again');
    const wolf = {
      species: 'wolf',
      name: name(a),
      why: 'alone in the open',
      fight: '',
      bitten: '',
    };
    tell('wild.attacked', [a], wolf);
    const bite = { name: name(a), what: 'was bitten', wound: 'a deep bite', serious: 'yes' };
    tell('health.hurt', [a], bite);
    expect(texts(a).slice(2)).toEqual([expect.stringMatching(/^A wolf went for (him|her), alone/)]);
  });

  it('keeps nothing secret about a child, and what everyone saw', () => {
    // Not grown for their people, and grown but under 18, are both children here.
    for (const [race, age] of [
      ['dwarf', 20],
      ['orc', 16],
    ] as const) {
      const { a, b, name, tell, texts } = valley();
      Object.assign(a, { race, born: 1 - age });
      const gift = { tier: 'a strong', school: 'fire', unknown: 'and nobody knows' };
      for (const p of [a, b]) tell('gift.came', [p], { name: name(p), ...gift });
      tell('gift.outburst', [a], { name: name(a), why: 'fear', what: 'fire', did: 'x' });
      expect(texts(a)).toEqual([expect.stringContaining('gift broke out')]);
      expect(texts(b)).toHaveLength(1);
    }
  });
});

describe('the telling', () => {
  it('gives a season its three weightiest in order, each with its why, a year later', () => {
    const { w, a, b, name, tell, later } = valley();
    const cause = tell('people.movedHome', [b], { name: name(b), whose: 'x', size: 'hut' });
    const small = { name: name(a), what: 'fine fare' };
    tell('food.firstFine', [a], small);
    for (const [k, word] of ['One', 'Two', 'Three'].entries())
      tell('song.made', [a], { bard: name(a), song: word }, k ? [] : [cause]);
    later(337);
    const life = lifeStory(w, content, a.id)!;
    expect(life.opening.text).toContain('with the founders');
    expect(life.seasons).toHaveLength(1);
    expect(life.seasons[0]!.all).toBe(4);
    expect(life.seasons[0]!.told.map((m) => m.text.match(/“(\w+)”/)?.[1])).toEqual([
      ...['One', 'Two', 'Three'],
    ]);
    const why = whyOf(w, life.seasons[0]!.told[0]!.line);
    expect(why.map((c) => [c.event.id, c.older])).toContainEqual([cause, false]);
  });

  it('says so when a secret ended untold, and not when the valley knew', () => {
    for (const known of [0, 1]) {
      const { w, a, name, tell, texts } = valley();
      const said = { name: name(a), sign: 'x', how: '', why: 'x', secret: '', path: 'schemer' };
      const opened = tell('dark.opened', [a], said);
      const row = path(a, opened, { known, ended: w.tick, end: 'dry' });
      addEntity(w, 'path', row);
      tell('dark.ended', [a], { name: name(a), path: 'schemer', end: 'x', why: 'x' });
      expect(texts(a)[1]!.endsWith('nobody ever knew.')).toBe(!known);
    }
  });
});

describe("a path cut short, or a child's", () => {
  const said = (p: EntityRow) => ({ name: p['name'] as string, path: 'schemer', why: 'x' });
  const opened = { sign: 'x', how: '', secret: '' };

  it('says nobody knew when death cut it', () => {
    const { w, a, tell, texts, die } = valley();
    const line = tell('dark.opened', [a], { ...said(a), ...opened });
    addEntity(w, 'path', path(a, line, { ended: w.tick, end: 'died' }));
    expect(texts(a)[0]).not.toContain('nobody ever knew');
    die(a);
    expect(texts(a)[0]).toMatch(/nobody ever knew\.$/);
  });

  it('tells no end of a path opened while they were a child', () => {
    const { w, a, tell, texts } = valley();
    a['born'] = 1 - 17;
    const line = tell('dark.opened', [a], { ...said(a), ...opened });
    addEntity(w, 'path', path(a, line, { ended: w.tick, end: 'dry' }));
    a['born'] = 1 - 60;
    tell('dark.ended', [a], { ...said(a), end: 'x' });
    expect(texts(a)).toEqual([]);
  });

  it('buries by the hand that dug, and offers who struck the blow', () => {
    const { w, a, b, c, d, name, tell, texts, die } = valley();
    die(a);
    tell('dark.blood', [a, d], { name: name(a), other: name(d), kin: 'x' });
    const grave = { name: name(a), by: name(c), mourners: 'x', them: 'him' };
    tell('health.buried', [a, b, c], grave);
    expect(texts(b)).toEqual([]);
    expect(texts(c)).toEqual([expect.stringMatching(/ buried /)]);
    expect(texts(a)).toHaveLength(1);
    expect(nextAfter(w, content, a.id)[0]).toMatchObject({ person: d.id });
  });
});

describe('how long a life is kept', () => {
  it("lets go of the dead after a year unless the valley tells of them, never the living's", () => {
    const { w, a, b, c, name, tell, die, later } = valley();
    tell('tale.byname', [b], { name: name(b), word: 'the Bold', tale: 'x' });
    die(a);
    die(b);
    later(300);
    expect(lifeStory(w, content, a.id)).toBeDefined();
    later(60);
    expect(lifeStory(w, content, a.id)).toBeUndefined();
    expect(lifeStory(w, content, b.id)!.count).toBe(2);
    expect(lifeStory(w, content, c.id)).toBeDefined();
  });

  it('writes nothing and moves nobody: a ledger reads the same without it', () => {
    const run = (systems: typeof SYSTEMS) => {
      const sim = createSim(content, systems);
      const w = createWorld(sim, 'anvil/1');
      return step(w, sim, TICKS_PER_DAY / 2).map((e) => renderEvent(e, sim.templates));
    };
    expect(run(SYSTEMS)).toEqual(run(SYSTEMS.filter((s) => s !== livesSystem)));
  });
});

describe('who comes next', () => {
  it('takes one from each tie in turn, living grown-ups only, each with why', () => {
    const { w, a, b, c, d, name, die } = valley();
    const e = alive(w)[4]!;
    const mind = (p: EntityRow, memory: string, weight: number) =>
      addEntity(w, 'memory', {
        ...{ person: p.id, memory, until: 1e9, line: 0, about: a.id, weight, since: 0 },
        ...{ first: 0, last: 0, days: 0, mask: 0, fresh: 0 },
      });
    Object.assign(a, { partner: b.id });
    Object.assign(b, { partner: a.id });
    mind(c, 'grief', 8);
    mind(d, 'ran-away', 4);
    mind(e, 'grief', 2);
    die(a);
    const next = nextAfter(w, content, a.id);
    expect(next.map((n) => n.person)).toEqual([b.id, d.id, c.id]);
    expect(next[1]!.why).toMatch(new RegExp(`mind: ran and left ${name(a)} to it\\.$`));
    b['status'] = 'gone';
    d['born'] = 1 - 5;
    expect(nextAfter(w, content, a.id).map((n) => n.person)).toEqual([c.id, e.id]);
  });

  it('offers those with the most to tell, most first', () => {
    const { w, a, b, name, tell } = valley();
    tell('song.made', [b], { bard: name(b), song: 'One' });
    tell('song.made', [b], { bard: name(b), song: 'Two' });
    tell('song.made', [a], { bard: name(a), song: 'Three' });
    expect(mostToTell(w, content).map((r) => r.person)).toEqual([b.id, a.id]);
  });
});
