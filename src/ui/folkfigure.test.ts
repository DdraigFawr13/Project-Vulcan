// The band's figures (8U Slice 3): every people at every age has a body and a head in dyes it
// knows, and the same person always looks the same.
import { describe, expect, it } from 'vitest';
import { content } from '../content/index.ts';
import { dyesOf, heightOf, isChild, lookOf, SKINS } from '../render/folk/index.ts';
import type { PersonView } from '../worker/index.ts';
import { FIGURE, figureOf, headTop } from './folkfigure.ts';

const person = (over: Partial<PersonView>): PersonView =>
  ({
    id: 1,
    name: 'Ada',
    race: 'human',
    sex: 'f',
    age: 30,
    trade: 'Cooking',
    look: { hair: 'long', hairColour: '#553311', dress: '#777777' },
    ...over,
  }) as PersonView;

const hairs = Object.keys(content.band.hairStyles).map((h) => (h === 'bald' ? '' : h));
const everyone = content.races
  .filter((r) => r.id in SKINS)
  .flatMap((r) =>
    [0.1, 0.5, 0.99]
      .map((k) => k * r.maturityYears)
      .concat([1, r.lifespanYears * 0.7, r.lifespanYears * 0.95].map((y) => y + r.maturityYears))
      .flatMap((age) =>
        ['f', 'm'].flatMap((sex) =>
          hairs.flatMap((hair) =>
            Array.from({ length: 12 }, (_, id) =>
              person({
                id,
                race: r.id,
                sex,
                age,
                look: { hair, hairColour: '#553311', dress: '#777777' },
              }),
            ),
          ),
        ),
      ),
  );

describe('figures of the band', () => {
  it('draws all seven peoples at every age, whole and in known dyes', () => {
    expect(new Set(everyone.map((p) => p.race)).size).toBe(7);
    const bad = everyone.filter((p) => {
      const look = lookOf(p);
      const dyes = dyesOf(look);
      const [body, head] = figureOf(look);
      const top = headTop(look);
      return (
        !body?.parts.length ||
        !head?.parts.length ||
        figureOf(look).some((x) => x.parts.some(([d, dye]) => !d || !dyes[dye])) ||
        !(top >= 0 && top < FIGURE.ground - 30)
      );
    });
    expect(bad.map((p) => `${p.race} ${p.age} ${p.sex} ${p.look.hair}`)).toEqual([]);
  });

  it('keeps one look for a person, whatever their trade or place', () => {
    for (const p of everyone.slice(0, 50)) {
      const { tool: _, ...was } = lookOf(p);
      const { tool: __, ...now } = lookOf({ ...p, trade: 'Mining', ...{ home: 'Elsewhere' } });
      expect(now).toEqual(was);
    }
  });

  it('grows a child a little each year until they are of age', () => {
    const tall = [2, 8, 14, 30].map((age) => lookOf(person({ age })));
    expect(tall.map(isChild)).toEqual([true, true, true, false]);
    const heights = tall.map(heightOf);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(new Set(heights).size).toBe(4);
  });
});
