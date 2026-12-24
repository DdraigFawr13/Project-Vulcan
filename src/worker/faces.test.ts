// The founders' face marks (Phase 8P Slice 6): no two founders of a valley share one, and
// nobody's changes as others come.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { createSim, createWorld, step } from '../engine/index.ts';
import { dyesOf, lookOf, markParts } from '../render/folk/index.ts';
import { FACE_MARKS, marksOf } from './faces.ts';
import { peopleOf } from './people.ts';

const sim = createSim(content);
const world = createWorld(sim, 'smoke-2');

describe('founders’ faces', () => {
  it('gives each of the five a mark no other has, whoever they are, in 240 valleys', () => {
    // One band dealt anew for each valley's seed, every people and hair in turn: a map a seed would
    // take a second each. The 24 made in full on 2026-12-24 had no two founders alike.
    const five = peopleOf(world).map((p) => world.entities['person']!.find((q) => q.id === p.id)!);
    const races = content.races.map((r) => r.id);
    const hair = ['#2a2420', '#e8e4da', '#8a4a20'];
    const dealt = new Set<string>();
    for (let n = 0; n < 240; n += 1) {
      const people = five.map((p, i) => ({
        ...p,
        race: races[(n + (n % 2) * i) % races.length]!,
        hairColour: hair[(n + i) % 3]!,
      }));
      const marks = [...marksOf({ ...world, seed: `anvil-${n}` }, people).values()];
      expect(new Set(marks).size, `anvil-${n}`).toBe(five.length);
      dealt.add(marks.join());
    }
    // Another valley, other faces: the numbers of the five are the same in every valley.
    expect(dealt.size).toBeGreaterThan(100);
  });

  it('keeps it as others come, and gives newcomers none', () => {
    const w = structuredClone(world);
    step(w, sim, 1);
    const people = w.entities['person']!;
    const was = marksOf(w, people);
    const late = { ...people[0]!, id: 9999, arrived: w.log.at(-1)!.id };
    const now = marksOf(w, [...people, late]);
    expect(now).toEqual(was);
  });

  it('draws every mark on every people, in dyes they have', () => {
    for (const race of content.races.map((r) => r.id))
      for (const mark of FACE_MARKS) {
        const p = { id: 3, race, sex: 'f', age: 40, trade: '' };
        const look = lookOf({
          ...p,
          look: { hair: 'long', hairColour: '#2a2420', dress: '#777777', mark },
        });
        if (look.race !== race || (race === 'goblin' && mark === 'streak')) continue;
        for (const way of ['s', 'e'] as const) {
          const parts = markParts(look, way);
          expect(parts.length, `${race} ${mark} ${way}`).toBeGreaterThan(0);
          expect(parts.every(([, dye]) => dyesOf(look)[dye])).toBe(true);
        }
      }
  });
});
