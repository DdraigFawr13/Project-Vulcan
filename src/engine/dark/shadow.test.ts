// 6E Slice 4 part B (V-262): the prophet names a day that comes true at the moot, and the
// followers break away as a sect named from the faith's schism names; the zealot blames an
// outsider (never a child) and accuses them at the moot, the line naming who agreed (those who
// fear the named one from a sign or spell of theirs, V-334 q2), and the
// Strange ways law deciding what follows; the schemer's gifts lean the vote and are undone when
// the valley finds them out.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  addMemory,
  allLines,
  createSim,
  createWorld,
  darkSystem,
  step,
  type EntityRow,
} from '../index.ts';
import { findEvent } from '../log/index.ts';
import { contextFor } from '../sim/system.ts';
import { trustBy } from '../colony/vote.ts';
import { endPath } from './end.ts';
import { foretold, prophetDay, prophetMoot } from './prophet.ts';
import { schemerDay } from './schemer.ts';
import { signs } from './watch.ts';
import { misfortune, zealotDay, zealotMoot } from './zealot.ts';

type World = ReturnType<typeof createWorld>;
const blightData = { crop: 'oats', x: 1, y: 1, wet: 9, span: 'a week', again: '', early: '' };
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
/** The Strange ways law at `setting`. */
function rowOfLaw(w: World, setting: string): EntityRow {
  const id = addEntity(w, 'law', { law: 'strange-ways', setting, line: 1, changed: w.tick });
  return w.entities['law']!.find((l) => l.id === id)!;
}
const living = (w: World) => (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');

function valley() {
  const sim = createSim(content);
  const w = createWorld(sim, 'anvil');
  step(w, sim, 61); // an hour in: everyone holds a faith
  w.entities['role'] = [];
  const ctx = contextFor(w, sim, darkSystem);
  const people = living(w) as EntityRow[];
  const day = () => ctx.emit('calendar.day', { data: { day: 1, month: 'x' } });
  const walk = (p: EntityRow, path: string, stage: number, line: number) =>
    addEntity(w, 'path', {
      ...{ person: p.id, path, stage, since: w.tick, line, opened: line, how: 'history' },
      ...{ fed: w.tick, feedLine: line, known: 0, seen: 0, rich: 0, ended: 0, end: '', about: 0 },
    });
  const rowOf = (id: number) => w.entities['path']!.find((r) => r.id === id)!;
  /** A moot held now among `there`. */
  const moot = (there: EntityRow[]) => {
    const line = day();
    return { id: 0, at: w.tick, line, there: there.map((q) => q.id), outside: [] } as EntityRow;
  };
  /** `q` holds the story of line `event` at `level`. */
  const holds = (q: EntityRow, event: number, tale: string, about: number, level: number) => {
    const story =
      w.entities['story']?.find((s) => s['event'] === event)?.id ??
      addEntity(w, 'story', { tale, event, words: '', about, told: 0 });
    addEntity(w, 'tale', { person: q.id, story, level, teller: 0, line: event, heard: 0, day: 0 });
  };
  return { sim, w, ctx, people, day, walk, rowOf, moot, holds };
}

describe("faith's shadow, part B", () => {
  it('a prophecy comes true at the moot and the followers break away as a named sect', () => {
    const { w, ctx, people, day, walk, rowOf, moot, holds } = valley();
    const [p, ...rest] = people as [EntityRow, ...EntityRow[]];
    addMemory(ctx, p.id, 'lost-spouse', day(), rest[0]!.id);
    const row = rowOf(walk(p, 'prophet', 1, day()));
    prophetDay(ctx);
    const [said] = lines(w, 'dark.prophecy');
    expect(said?.data['what']).toBe('one of us will be in the ground'); // from the loss behind it
    // A death of old age foretells nothing (6E Slice 4 review); another before the day makes it
    // true, and at the first moot after the day all see it.
    const old = ctx.emit('health.died', {
      actors: [rest[2]!.id],
      data: { name: 'x', where: 'y', cause: content.family.old.cause.replace('{them}', 'her') },
    });
    foretold(ctx, findEvent(w.log, old)!);
    expect(ctx.state[`prophecy#${row.id}?`]).toBe(0);
    const died = ctx.emit('health.died', {
      actors: [rest[3]!.id],
      data: { name: 'x', where: 'y', cause: 'z' },
    });
    foretold(ctx, findEvent(w.log, died)!);
    prophetMoot(ctx, moot(rest)); // before the day: not yet
    expect(lines(w, 'dark.foretold')).toHaveLength(0);
    w.tick += content.callings.dark.prophecy.days * 1440;
    prophetMoot(ctx, moot(rest));
    const [came] = lines(w, 'dark.foretold');
    expect(came?.causes).toContain(died);
    // Three who hold the tale at its worst and lean their way (kin, friends or devout) follow.
    for (const q of rest.slice(0, 3)) {
      holds(q, came!.id, 'foretold', p.id, 2);
      addEntity(w, 'trait', { person: q.id, trait: 'devout' });
    }
    row['stage'] = 2;
    prophetDay(ctx);
    const [cult] = lines(w, 'dark.cult');
    const creed = w.entities['creed']!.find((c) => c['cult'] === row.id)!;
    const faith = content.faiths.defs.find((f) => f.id === creed['faith'])!;
    expect(creed['name']).toBe(faith.schismNames![0]);
    expect(cult?.data['sect']).toBe(creed['name']);
    expect(cult?.actors).toEqual([p.id, ...rest.slice(0, 3).map((q) => q.id)]);
    // Its stone's place is kept for the map (6E Slice 5): a tile index plus one.
    expect(ctx.state[`stone#${creed.id}`]).toBeGreaterThan(0);
    // The path over, the followers go back to the creed they held.
    endPath(ctx, row, 'dry', cult!.id, 'test');
    prophetDay(ctx);
    expect(lines(w, 'dark.scattered')).toHaveLength(1);
    const back = w.entities['faithful']!.filter((f) => f['creed'] === creed.id);
    expect(back).toHaveLength(0);
  });

  it('a known cult loses its prophet at the next moot under Drive out, and only there (V-430)', () => {
    const { w, ctx, people, day, walk, rowOf, moot } = valley();
    const [p, ...rest] = people as [EntityRow, ...EntityRow[]];
    const row = rowOf(walk(p, 'prophet', 2, day()));
    const line = day();
    const held = w.entities['faithful']!.map((f) => f['creed']);
    const cult = addEntity(w, 'creed', {
      ...{ faith: 'x', name: 'The Few', title: 'Prophet', kind: '', shrine: 0 },
      ...{ line, priest: p.id, named: line, cult: row.id },
    });
    for (const f of w.entities['faithful']!.slice(0, 3))
      Object.assign(f, { was: f['creed'], creed: cult });
    const law = rowOfLaw(w, 'watch');
    row['known'] = day();
    prophetMoot(ctx, moot(rest));
    expect([row['end'], p['status']]).toEqual(['', 'alive']);
    law['setting'] = 'drive';
    row['known'] = 0;
    prophetMoot(ctx, moot(rest));
    expect(row['end']).toBe('');
    row['known'] = day();
    prophetMoot(ctx, moot(rest));
    expect(row['end']).toBe('cast');
    expect(lines(w, 'defy.left').at(-1)!.actors[0]).toBe(p.id);
    prophetDay(ctx);
    expect(lines(w, 'dark.scattered')).toHaveLength(1);
    expect(w.entities['faithful']!.map((f) => f['creed'])).toEqual(held);
  });

  it('a false prophecy ends the path failed', () => {
    const { w, ctx, people, day, walk, rowOf, moot } = valley();
    const [p, ...rest] = people as [EntityRow, ...EntityRow[]];
    const row = rowOf(walk(p, 'prophet', 1, day()));
    prophetDay(ctx);
    w.tick += content.callings.dark.prophecy.days * 1440;
    prophetMoot(ctx, moot(rest));
    expect(row['end']).toBe('failed');
    const kind = content.callings.dark.prophecy.kinds[0]!;
    const [ended] = lines(w, 'dark.ended');
    expect(ended?.data['why']).toMatch(/^the day came and went, and no /);
    expect(content.callings.dark.prophecy.kinds.every((k) => !k.none.startsWith('not'))).toBe(true);
    expect(kind.none).not.toContain(kind.word);
  });

  it('a prophecy may foretell what the valley saw lately; each sees its sign once', () => {
    const { w, ctx, people, day, walk, rowOf } = valley();
    const [p] = people as [EntityRow, ...EntityRow[]];
    // The band about the prophet: an hour in, a pastime may have taken someone out of sight
    // (6U Slice 2), and the clock below jumps with nobody moving.
    for (const q of people) Object.assign(q, { x: p['x'], y: p['y'], z: p['z'] });
    // A blight in the valley this year: a prophet with no loss behind it foretells blight.
    const blight = ctx.emit('field.blight', { data: blightData });
    foretold(ctx, findEvent(w.log, blight)!);
    const row = rowOf(walk(p, 'prophet', 1, day()));
    prophetDay(ctx);
    expect(lines(w, 'dark.prophecy')[0]?.data['what']).toBe('blight will take the fields');
    // Telling of the day to come: a sign a week, each grown-up seeing it once a prophecy.
    for (let i = 0; i < 8; i++) {
      w.tick += content.callings.dark.seen * 1440;
      signs(ctx);
    }
    const saw = lines(w, 'dark.sign').map((e) => e.actors[1]);
    expect(saw.length).toBeGreaterThan(1);
    expect(new Set(saw).size).toBe(saw.length);
    expect(row['stage']).toBe(1);
  });

  it('the zealot blames an outsider, never a child, and the moot line names who agreed', () => {
    const { w, ctx, people, day, walk, rowOf, moot, holds } = valley();
    const [z, out, kid, b, c] = people as [EntityRow, EntityRow, EntityRow, EntityRow, EntityRow];
    for (const q of [out, kid])
      addEntity(w, 'role', { person: q.id, role: 'outsider', points: 9, why: '' });
    kid['born'] = (z['born'] as number) + 24; // a child, standing nearest: never blamed
    Object.assign(kid, { x: z['x'], y: z['y'] });
    const blight = ctx.emit('field.blight', { data: blightData });
    misfortune(ctx, findEvent(w.log, blight)!);
    const row = rowOf(walk(z, 'zealot', 1, day()));
    zealotDay(ctx);
    expect(row['about']).toBe(out.id);
    const [blamed] = lines(w, 'dark.blamed');
    expect(blamed?.causes).toContain(blight);
    // At the moot: b, of a people wary of magic, saw a sign of out's gift and fears them (V-334
    // q2); c holds only the blame tale. Half agree, so under Welcome they are shunned.
    row['stage'] = 2;
    b['culture'] = 'skarn';
    holds(b, day(), 'gift-sign', out.id, 1);
    holds(c, blamed!.id, 'blame', out.id, 1);
    zealotMoot(ctx, moot([b, c, out]));
    const [said] = lines(w, 'dark.accused');
    expect(said?.data['agreed']).toBe(b['name']);
    expect(said?.data['n']).toBe(1);
    expect(said?.data['of']).toBe(2);
    expect(row['end']).toBe('named');
    expect(
      w.entities['memory']!.some((m) => m['person'] === out.id && m['memory'] === 'shunned'),
    ).toBe(true);
  });

  it('a zealot ready to accuse with nobody to blame lets the curse talk go', () => {
    const { w, ctx, people, day, walk, rowOf } = valley();
    const [z] = people as [EntityRow];
    const blight = ctx.emit('field.blight', { data: blightData });
    misfortune(ctx, findEvent(w.log, blight)!);
    const row = rowOf(walk(z, 'zealot', 1, day()));
    zealotDay(ctx); // still blaming: no outsider and no cell, but not ready to accuse
    expect(row['ended']).toBe(0);
    row['stage'] = 2;
    zealotDay(ctx);
    expect(row['end']).toBe('dry');
    expect(lines(w, 'dark.ended')[0]?.data['why']).toBe('found nobody to blame');
  });

  it('a zealot may blame one walking another strange path: the prophet', () => {
    const { w, ctx, people, day, walk, rowOf } = valley();
    const [z, seer] = people as [EntityRow, EntityRow];
    w.entities['bond'] = []; // strangers to each other
    const blight = ctx.emit('field.blight', { data: blightData });
    misfortune(ctx, findEvent(w.log, blight)!);
    walk(seer, 'prophet', 1, day());
    const row = rowOf(walk(z, 'zealot', 1, day()));
    zealotDay(ctx);
    expect(row['about']).toBe(seer.id);
  });

  it('too few agree and the zealot is shamed; under Drive out the accused is cast out', () => {
    const { w, ctx, people, day, walk, rowOf, moot, holds } = valley();
    const [z, out, b, c, d] = people as [EntityRow, EntityRow, EntityRow, EntityRow, EntityRow];
    addEntity(w, 'role', { person: out.id, role: 'outsider', points: 9, why: '' });
    const blight = ctx.emit('field.blight', { data: blightData });
    misfortune(ctx, findEvent(w.log, blight)!);
    const first = rowOf(walk(z, 'zealot', 2, day()));
    zealotDay(ctx);
    zealotMoot(ctx, moot([b, c, d]));
    expect(first['end']).toBe('rebuffed');
    addEntity(w, 'law', { law: 'strange-ways', setting: 'drive', line: day(), changed: w.tick });
    const again = rowOf(walk(b, 'zealot', 2, day()));
    zealotDay(ctx);
    const sign = day();
    for (const q of [c, d]) {
      q['culture'] = 'skarn';
      holds(q, sign, 'gift-sign', out.id, 1);
    }
    zealotMoot(ctx, moot([c, d, z]));
    expect(again['end']).toBe('named');
    expect(lines(w, 'dark.accused').at(-1)!.data['then']).toBe(
      `${out['name']} is to be driven out`,
    );
    expect(lines(w, 'defy.left').at(-1)!.actors[0]).toBe(out.id);
  });

  it("the schemer's gifts lean the vote, and are undone when found out", () => {
    const { w, ctx, people, day, walk, rowOf } = valley();
    const [s, q] = people as [EntityRow, EntityRow];
    const row = rowOf(walk(s, 'schemer', 0, day()));
    const before = trustBy(w, content, q, { p: s, trust: 0 }, new Set(), 0);
    schemerDay(ctx);
    const [gift] = lines(w, 'dark.gift');
    const to = w.entities['person']!.find((x) => x.id === gift!.actors[1])!;
    expect(trustBy(w, content, to, { p: s, trust: 0 }, new Set(), 0)).toBeGreaterThan(
      to.id === q.id ? before : trustBy(w, content, q, { p: s, trust: 0 }, new Set(), 0),
    );
    schemerDay(ctx); // once in its days
    expect(lines(w, 'dark.gift')).toHaveLength(1);
    endPath(ctx, row, 'shamed', gift!.id, 'the valley knows');
    expect(w.entities['memory']!.some((m) => m['memory'] === 'gift-from')).toBe(false);
  });
});
