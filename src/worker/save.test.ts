// The save boundary: a save survives the browser's structured clone (what IndexedDB and
// postMessage do to it) whole, and one from other content, another format or damaged is refused.
import { serialize } from 'node:v8';
import { describe, expect, it } from 'vitest';
import { content, contentHash } from '../content/index.ts';
import {
  addEntity,
  ageOf,
  allLines,
  createSim,
  createWorld,
  recordOf,
  SYSTEMS,
  step,
  submitCommand,
  TICKS_PER_DAY,
  toNdjson,
  type EntityRow,
  type System,
} from '../engine/index.ts';
import { peopleOf } from './people.ts';
import { checkSave, OtherVersion, SAVE_VERSION, saveOf, type SaveFile } from './save.ts';

// A test-only entity kind (P2.0): real kinds arrive with P2.1 (colonists) and P2.4 (items). Its
// first row remembers the world's first day line, so the seal must keep that line as a stub.
const keeper: System = {
  id: 'test-keeper',
  every: 'day',
  tables: { keeper: { name: 'text', memory: 'events', holder: 'entity', age: 'count' } },
  init: (ctx) => {
    const first = ctx.world.log.at(-1)!.id;
    addEntity(ctx.world, 'keeper', { name: 'Bryn', memory: [first], holder: 0, age: 30 });
    addEntity(ctx.world, 'keeper', { name: 'Celyn', memory: [], holder: 1, age: 4 });
  },
};
const sim = createSim(content, [...SYSTEMS, keeper]);
const world = createWorld(sim, 'save-test');
step(world, sim, 10 * TICKS_PER_DAY);

/** A reached level for a save that has none yet. */
const levelOf = (s: SaveFile) => ({
  tiles: new Uint8Array(s.state.map.tiles.length),
  tileCauses: new Int32Array(s.state.map.tiles.length),
  features: new Uint8Array(s.state.map.tiles.length),
  known: new Uint8Array(s.state.map.tiles.length),
  chunkVersions: [...s.state.map.chunkVersions],
});

/** Adds a mining-shaft row to a save, sound but for what `fields` change. */
const addShaft = (s: SaveFile, fields: Record<string, string | number>) => {
  const id = s.state.nextEntityId;
  s.state.nextEntityId += 1;
  (s.state.entities['shaft'] ??= []).push({
    id,
    ...{
      x: 1,
      y: 1,
      metal: 'iron',
      to: 1,
      state: 'planned',
      depth: 0,
      sentBack: 0,
      line: 1,
      why: '',
    },
    ...fields,
  });
};

describe('saves', () => {
  it('round-trips a world through a structured clone unchanged', () => {
    const save = structuredClone(saveOf(world, contentHash));
    expect(save).toMatchObject({ version: SAVE_VERSION, seed: 'save-test', tick: world.tick });
    const loaded = checkSave(save, contentHash, content, sim.tables);
    expect(loaded).toEqual(world);
    // Ten days in, the first days are sealed; the remembered line stays as a stub.
    expect(world.segments.length).toBeGreaterThan(0);
    const memory = world.entities['keeper']![0]!['memory'] as number[];
    expect(recordOf(world, memory[0]!)).toMatchObject({ id: memory[0] });
    expect(world.log[0]!.id).toBeGreaterThan(memory[0]!);
    // Save, reload and continue gives the same ledger as an unbroken run (the P0.5 done-when).
    const unbroken = structuredClone(world);
    step(loaded, sim, 10 * TICKS_PER_DAY);
    step(unbroken, sim, 10 * TICKS_PER_DAY);
    expect(toNdjson(allLines(loaded))).toBe(toNdjson(allLines(unbroken)));
    // Two 10-day runs of a whole world (28 days each took 11 s under a full local run; the
    // rule is the same at any length once the sealed segments are in play, as they are by day 10).
  }, 30000);

  // V-401: a valley saved when goblins could wed at 10 opens, with nobody under 18 paired and
  // whom they are drawn to left off their sheet.
  it('opens an older save with those wed or courting under 18 unpaired, and no one else', () => {
    const old = structuredClone(saveOf(world, contentHash));
    const [a, b, c, d] = old.state.entities['person']!;
    const year = ageOf(old.state, content, a!) + (a!['born'] as number);
    const wed = (p: EntityRow, q: EntityRow) => {
      [p['partner'], q['partner']] = [q.id, p.id];
      const row = { a: Math.min(p.id, q.id), b: Math.max(p.id, q.id), close: 80, state: 'wed' };
      addEntity(old.state, 'bond', { ...row, since: 0, line: 1, due: 9e6, expect: 1, last: 0 });
    };
    old.state.entities['bond'] = [];
    Object.assign(a!, { race: 'goblin', born: year - 14 });
    for (const p of [b!, c!, d!]) p['born'] = year - 60;
    wed(a!, b!);
    wed(c!, d!);
    const loaded = checkSave(structuredClone(old), contentHash, content, sim.tables);
    const [x, y, z, w] = loaded.entities['person']!;
    expect([x, y, z, w].map((p) => p!['partner'])).toEqual([0, 0, d!.id, c!.id]);
    expect(loaded.entities['bond']!.map((r) => r['a'])).toEqual([Math.min(c!.id, d!.id)]);
    const drawn = new Set(content.family.orientations.flatMap((o) => [o.name, o.woman]));
    const shows = peopleOf(loaded).map((p) => p.traits.some((t) => drawn.has(t.name)));
    expect(shows.slice(0, 4)).toEqual([false, true, true, true]);
    // It plays on, and saves and opens again.
    step(loaded, sim, 2 * TICKS_PER_DAY);
    expect(x!['partner']).toBe(0);
    const again = structuredClone(saveOf(loaded, contentHash));
    expect(checkSave(again, contentHash, content, sim.tables)).toEqual(loaded);
  });

  it('refuses a save from other content, another format or damaged', () => {
    const save = () => structuredClone(saveOf(world, contentHash));
    const check = (s: unknown) => () => checkSave(s, contentHash, content, sim.tables);
    expect(check({ ...save(), contentHash: 'other' })).toThrow(
      'different game content (other in the save',
    );
    expect(check({ ...save(), version: 0 })).toThrow('save format 0');
    // Only those two say the version changed; the page blames an older game for nothing else.
    expect(check({ ...save(), contentHash: 'other' })).toThrow(OtherVersion);
    expect(check({ ...save(), version: 0 })).toThrow(OtherVersion);
    expect(check('{}')).toThrow('damaged');
    expect(check('{}')).not.toThrow(OtherVersion);
    // A map or ledger broken inside a well-formed record is caught too.
    const damage = [
      (s: SaveFile) => (s.state.map.tiles = s.state.map.tiles.slice(1)),
      (s: SaveFile) => (s.state.map.tiles[5] = 99),
      (s: SaveFile) => s.state.map.chunkVersions.pop(),
      (s: SaveFile) => s.state.log.reverse(),
      (s: SaveFile) => s.state.stubs.push({ id: 1, tick: 0, type: 'world.begun' }),
      (s: SaveFile) => (s.state.stubs[0]!.type = 7 as unknown as string),
      // Entity tables are checked against their declared fields, whatever the kind.
      (s: SaveFile) => (s.state.entities['keeper']![0]!['age'] = -1),
      (s: SaveFile) => (s.state.entities['keeper']![1]!['holder'] = s.state.nextEntityId + 5),
      (s: SaveFile) => (s.state.entities['keeper']![0]!['memory'] = [s.state.nextEventId]),
      (s: SaveFile) => (s.state.entities['keeper']![1]!['id'] = 1),
      (s: SaveFile) => (s.state.entities['stranger'] = []),
      (s: SaveFile) => (s.state.entities['keeper']![0]!['extra'] = 1),
      (s: SaveFile) => (s.state.nextEventId = 1),
      (s: SaveFile) => (s.state.map.biomes = new Uint8Array(3)),
      (s: SaveFile) => (s.state.map.features[0] = 250),
      (s: SaveFile) => (s.state.map.snow = new Uint8Array(3)),
      (s: SaveFile) => (s.state.map.startX = 1e6),
      (s: SaveFile) => s.state.map.levels.pop(),
      (s: SaveFile) => (s.state.map.rock = new Uint8Array(3)),
      (s: SaveFile) => (s.state.map.ice = new Uint8Array(3)),
      (s: SaveFile) => (s.state.map.snowLie = new Uint8Array(3)),
      (s: SaveFile) => (s.state.map.printAt = new Int32Array(3)),
      (s: SaveFile) => s.state.map.auraSpots.push({ ...s.state.map.auraSpots[0]!, school: 'none' }),
      // A face's seam names a feature (V-215); a level's known marks are 0 or 1.
      (s: SaveFile) => (s.state.map.faces[0] = 120),
      // Felled trees to regrow: a tile on the map, a known feature, due days never falling (V-202).
      (s: SaveFile) => s.state.map.regrow.push(1e7, 1, 5),
      (s: SaveFile) => s.state.map.regrow.push(0, 250, 5),
      (s: SaveFile) => s.state.map.regrow.push(0, 1, 9e6, 1, 1, 9e6 - 1),
      (s: SaveFile) => {
        s.state.map.levels[0] ??= levelOf(s);
        s.state.map.levels[0].known[0] = 2;
      },
      // A shaft is in a known state, no deeper than its level, on a level there is.
      (s: SaveFile) => addShaft(s, { state: 'sunk' }),
      (s: SaveFile) => addShaft(s, { depth: 3, to: 2 }),
      (s: SaveFile) => addShaft(s, { to: 99, depth: 0 }),
      // A level below one nobody has reached (worn tools sink a shaft early, so skip one past the
      // deepest reached).
      (s: SaveFile) => (s.state.map.levels[s.state.map.levels.length + 1] = levelOf(s)),
    ];
    for (const hurt of damage) {
      const bad = save();
      hurt(bad);
      expect(check(bad)).toThrow('damaged');
    }
    // The shaft row and regrow entries the damage cases bend are themselves sound.
    const sound = save();
    addShaft(sound, {});
    const due = (sound.state.map.regrow.at(-1) ?? 0) + 1;
    sound.state.map.regrow.push(0, 1, due, 1, 1, due);
    expect(check(sound)).not.toThrow();
  });

  // P1.3 done-when: a level not yet reached costs no memory. Structured-clone bytes (what
  // IndexedDB stores) are measured before and after stairs reach level 1. Only the level arrays are
  // measured: V8 writes a plain array in one of two layouts (2 or about 5.6 bytes an element) by
  // its internal element kind, and `map.tileCauses` flips kind while the tick runs, depending on
  // how warm the optimiser is from the test files run earlier in the worker (`isolate: false`).
  // Measured whole, the save grew by an extra 84 kB in about 1 run of 4.
  it('loads a save made once the band has laid out a field and gone to drink (5B Bundle 2)', () => {
    // Every column of a new row must be set: a field laid out without one broke every save.
    const sim = createSim(content);
    const world = createWorld(sim, 'smoke/2');
    // Saved the minute the field is laid out, before any daily tick fills a missing column in.
    while (!world.entities['field']?.length && world.tick < TICKS_PER_DAY) step(world, sim, 1);
    expect(world.entities['field']?.length).toBeGreaterThan(0);
    expect(
      checkSave(structuredClone(saveOf(world, contentHash)), contentHash, content, sim.tables),
    ).toEqual(world);
  });

  it('mends a save whose lambs were born without a hurt count, and no other gap', () => {
    // Lambs born before 2026-11-22 lacked `hurt`, so 5 of 8 ten-year saves were refused.
    const save = () => structuredClone(saveOf(world, contentHash));
    const check = (s: unknown) => () => checkSave(s, contentHash, content, sim.tables);
    expect(world.entities['animal']?.length).toBeGreaterThan(0);
    const lamb = save();
    delete lamb.state.entities['animal']![0]!['hurt'];
    expect(checkSave(lamb, contentHash, content, sim.tables)).toEqual(world);
    const gap = save();
    delete gap.state.entities['animal']![0]!['shorn'];
    expect(check(gap)).toThrow('other fields');
  });

  it('loads a save made once the moot has chosen a big work, and one from before the fix', () => {
    const w = createWorld(sim, 'anvil');
    const line = w.begunEvent;
    const at = w.tick;
    addEntity(w, 'lean', {
      ...{ kind: 'fish', state: 'known', was: '', line, at, base: 0, last: 0, due: 0, known: line },
      ...{ fail: 0, gone: 0, since: at, low: 0, piece: 0, asked: 0, got: 0, tried: 0, of: 0 },
      ...{ what: '', seen: 0, once: 0, cause: '', quiet: 0 },
    });
    addEntity(w, 'cause', { cause: 'fedWinter', by: 8, text: 'fed', line, until: 1e9 });
    const there = w.entities['person']!.map((p) => p.id);
    for (const p of w.entities['person']!) p['trade'] = 'fishing';
    addEntity(w, 'moot', {
      ...{ kind: 'moot', day: 0, state: 'held', called: there, there, outside: [], grudged: [] },
      ...{ protest: '', room: 4, line, law: '', talk: 0, lean: 0, heard: [], said: [], at },
    });
    while (!w.entities['bigwork']?.length && w.tick < at + TICKS_PER_DAY) step(w, sim, 60);
    expect(w.entities['bigwork']).toHaveLength(1);
    const load = (s: SaveFile) => checkSave(s, contentHash, content, sim.tables);
    const save = structuredClone(saveOf(w, contentHash));
    expect(load(structuredClone(save))).toEqual(w);
    for (const f of ['bed', 'dam', 'gate', 'pond']) delete save.state.entities['bigwork']![0]![f];
    expect(load(save)).toEqual(w);
  });

  it('mends the other rows made without a field before 2026-12-22', () => {
    const w = structuredClone(world);
    const [person, line, at] = [w.entities['person']![0]!.id, w.begunEvent, w.tick];
    const camp = {
      ...{ x: 1, y: 1, where: 'the woods', line, since: at, food: 0, known: 0, hungry: 0 },
      ...{ raided: 0, poached: 0, helped: 0, joined: at, tell: [], tellLines: [], told: 0 },
      ...{ toldBy: 0, ended: 0 },
    };
    const old: [string, Record<string, number | string | number[]>, Record<string, unknown>][] = [
      ['camp', camp, { deeds: '' }],
      ['skill', { person, skill: 'singing', level: 0, potential: 9, xp: 0 }, { used: 0 }],
      ['skycall', { caller: person, kind: 'rain', day: 9, by: 0, line }, { blamed: 0, eased: 0 }],
      ['taken', { person, place: 'the old wood', at, back: at, line, path: 0 }, { done: 0 }],
    ];
    for (const [table, row] of old) addEntity(w, table, row);
    const loaded = checkSave(
      structuredClone(saveOf(w, contentHash)),
      contentHash,
      content,
      sim.tables,
    );
    for (const [table, row, mended] of old)
      expect(loaded.entities[table]!.at(-1)).toMatchObject({ ...row, ...mended });
  });

  it('replaces the tick a gift of the fey was once given for its line', () => {
    const save = structuredClone(saveOf(world, contentHash));
    const [gift, other] = save.state.entities['item']!;
    const kept = other!['made'];
    gift!['made'] = save.state.nextEventId + 5;
    const items = checkSave(save, contentHash, content, sim.tables).entities['item']!;
    expect(items[0]!['made']).toBe(world.begunEvent);
    expect(items[1]!['made']).toBe(kept);
  });

  it('stores nothing for a level until it is reached', () => {
    const fresh = createWorld(sim, 'save-test');
    const bytes = () => serialize(fresh.map.levels).length;
    const before = bytes();
    expect(fresh.map.levels.every((level) => level === null)).toBe(true);
    const { startX: x, startY: y } = fresh.map;
    submitCommand(fresh, { tick: fresh.tick + 1, kind: 'cutStairs', data: { x, y, z: 0 } });
    step(fresh, sim, 1);
    const after = bytes();
    const level = fresh.map.levels[0]!;
    const own =
      level.tiles.byteLength +
      level.tileCauses.byteLength +
      level.features.byteLength +
      level.known.byteLength;
    // The reached level adds its own arrays and little else (chunk versions, two ledger lines).
    expect(after - before).toBeGreaterThanOrEqual(own);
    expect(after - before).toBeLessThan(own + 4000);
    expect(
      checkSave(structuredClone(saveOf(fresh, contentHash)), contentHash, content, sim.tables),
    ).toEqual(fresh);
  });
});
