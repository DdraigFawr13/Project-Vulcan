// P7 Slice 9 part 3 (V-364 q2, q5, defaults): the magic paths' signs on the map (secret till
// known), the carver's gilt mark over a warded door, and a glint over one who just cast.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { createSim, createWorld, emit, TICKS_PER_DAY } from '../engine/index.ts';
import { addEntity } from '../engine/entity/index.ts';
import { castGlint, magicMarks, wardMarks } from './magicmarks.ts';
import { workMarks } from './workview.ts';

const setup = () => {
  const sim = createSim(content);
  const world = createWorld(sim, 'ledger/1');
  const [p, q] = world.entities['person']!;
  return { sim, world, p: p!, q: q! };
};

describe('magic on the map', () => {
  it("a necromancer's night shows a pale light at the grave, dashed till known", () => {
    const { sim, world, p, q } = setup();
    addEntity(world, 'grave', { person: q.id, x: 12, y: 14, state: 'filled' });
    const path = addEntity(world, 'path', { person: p.id, path: 'necromancer', about: q.id });
    expect(magicMarks(world)).toEqual([]);
    const sat = emit(world, sim.templates, 'rite.sat', {
      actors: [p.id, q.id],
      data: { name: 'x', dead: 'y', grave: 'grave' },
    });
    expect(magicMarks(world)).toMatchObject([
      { kind: 'grave', x: 12, y: 14, known: false, why: sat },
    ]);
    world.entities['path']!.find((r) => r.id === path)!['known'] = 1;
    expect(magicMarks(world)[0]!.known).toBe(true);
    world.tick += TICKS_PER_DAY;
    expect(magicMarks(world)).toEqual([]);
  });

  it('a raised beast lies by its home door, and a ward shows its carver over it', () => {
    const { world, p } = setup();
    const door = 21 * world.map.width + 30;
    const home = addEntity(world, 'house', { x: 30, y: 18, w: 4, h: 4, door, state: 'built' });
    addEntity(world, 'raised', {
      ...{ kind: 'beast', what: 'A dead ox', by: p.id, home, line: world.begunEvent },
      ...{ until: world.tick + TICKS_PER_DAY, heard: 0 },
    });
    expect(magicMarks(world)).toMatchObject([{ kind: 'raised', x: 30, y: 21, known: false }]);
    expect(magicMarks(world)[0]!.text).toMatch(/^A dead ox lies pale by this door, raised by /);
    addEntity(world, 'ward', { house: home, carver: p.id, state: 'carved', ended: 0 });
    expect(wardMarks(world)).toEqual([{ x: 30, y: 21, school: 'gift' }]);
  });

  it('a glint shows for the hour after a cast', () => {
    const { sim, world, p } = setup();
    expect(castGlint(world, p)).toEqual({});
    emit(world, sim.templates, 'gift.cast', {
      actors: [p.id],
      data: { name: 'x', spell: 'y', what: 'z', first: '' },
    });
    expect(castGlint(world, p)).toEqual({ cast: 'gift' });
    world.tick += 61;
    expect(castGlint(world, p)).toEqual({});
  });

  it('a stone circle shows the stages standing, named as its own', () => {
    const { world } = setup();
    const id = addEntity(world, 'bigwork', {
      ...{ kind: 'circle', name: 'the Circle', state: 'building', stage: 1 },
      ...{ x: 20, y: 20, w: 5, h: 5 },
    });
    expect(workMarks(world)).toMatchObject([
      { label: 'the Circle · standing stones, 2 of 3', circle: 2 },
    ]);
    const w = world.entities['bigwork']!.find((r) => r.id === id)!;
    Object.assign(w, { state: 'done' });
    expect(workMarks(world)[0]!.circle).toBe(3);
    Object.assign(w, { state: 'ruin' });
    expect(workMarks(world)[0]!.circle).toBe(1);
  });
});
